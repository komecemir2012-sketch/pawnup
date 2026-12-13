-- PawnUp 1.3.3 kararlılık (2026-12-13)
--  1. Puanlar tek veritabanı işleminde: `settle_game(id)` iki oyuncunun puanını ve oyun satırındaki farkları birlikte
--     yazar (ya hepsi ya hiçbiri). Bir oyun yalnızca bir kez puanlanır (white_delta boşsa). Glicko-1 hesabı burada,
--     `supabase/functions/_shared/glicko1.ts` ile aynı formül; `tests/stabilitySql.test.ts` ikisini karşılaştırır.
--  2. `games.rev`: her güncellemede bir artan sürüm. Uygulama daha küçük `rev`li (gecikmiş) cevabı yok sayar.
--  3. Sunucuda zamanlanmış temizlik (pg_cron): `sweep_games()` her dakika süresi biten / başlamayan / terk edilen
--     oyunları bitirir ve puanlar. Kurallar `_shared/liveGame.ts` → `expirePatch` ile aynı (istemci açık olmasa da).
--  4. Misafir saklama: 7 gündür girmeyen misafir (anonim) hesaplar ve geride kalan misafir oyunları her gece silinir.
-- Tekrar çalıştırılabilir (idempotent).

create extension if not exists pg_cron with schema pg_catalog;

-- 2. sürüm sayacı ---------------------------------------------------------------
alter table public.games add column if not exists rev bigint not null default 0;

create or replace function public.games_bump_rev() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.rev := old.rev + 1;
  return new;
end $$;

drop trigger if exists games_bump_rev on public.games;
create trigger games_bump_rev before update on public.games
  for each row execute function public.games_bump_rev();

-- 1. Glicko-1 (glicko1.ts ile aynı sabitler) -----------------------------------------
-- RD yaşlanması: min(√(RD² + c²·gün), 350), c = 18
create or replace function public.glicko_age_rd(p_rd double precision, p_days double precision)
returns double precision language sql immutable set search_path = '' as $$
  select case when p_days is null or p_days <= 0 then least(p_rd, 350)
              else least(sqrt(p_rd * p_rd + 18.0 * 18.0 * p_days), 350) end
$$;

-- Tek rakibe karşı tek oyun: yeni (puan, RD)
create or replace function public.glicko_rate(r double precision, rd double precision, rj double precision, rdj double precision,
                                              score double precision, out rating double precision, out new_rd double precision)
language plpgsql immutable set search_path = '' as $$
declare
  q constant double precision := ln(10) / 400;
  gj double precision := 1 / sqrt(1 + (3 * q * q * rdj * rdj) / (pi() * pi()));
  e double precision := 1 / (1 + power(10, (-gj * (r - rj)) / 400));
  d2 double precision := 1 / (q * q * gj * gj * e * (1 - e));
  denom double precision := 1 / (rd * rd) + 1 / d2;
begin
  rating := greatest(100, r + (q / denom) * gj * (score - e));
  new_rd := least(350, greatest(45, sqrt(1 / denom)));
end $$;

-- Oyuncunun o türdeki güncel puanı (live-game `ratingOf` ile aynı): RD son oyundan beri yaşlanır; türde oyun yoksa
-- başlangıç en yakın oynanmış türden (önce daha yavaş olan), satır yoksa 800.
create or replace function public.rating_now(p_user uuid, p_category text, out rating double precision, out rd double precision, out games integer)
language plpgsql stable set search_path = '' as $$
declare
  mine public.ratings%rowtype;
  order_ text[] := array['bullet', 'blitz', 'rapid'];
  i integer := array_position(order_, p_category);
  dist integer;
  j integer;
  seed double precision;
begin
  select * into mine from public.ratings r where r.user_id = p_user and r.category = p_category;
  if not found then
    rating := 800; rd := 350; games := 0; return;
  end if;
  if mine.games = 0 then
    seed := mine.rating;
    <<outer>>
    for dist in 1..2 loop
      foreach j in array array[i + dist, i - dist] loop
        if j between 1 and 3 then
          select r.rating into rating from public.ratings r
           where r.user_id = p_user and r.category = order_[j] and r.games > 0;
          if found then seed := rating; exit outer; end if;
        end if;
      end loop;
    end loop;
    rating := seed; rd := 350; games := 0; return;
  end if;
  rating := mine.rating;
  rd := public.glicko_age_rd(mine.rd, extract(epoch from (now() - mine.updated_at)) / 86400.0);
  games := mine.games;
end $$;

-- Biten dereceli oyunu puanlar: tek işlem, oyun satırı kilitli, bir kez. Puanlandıysa true.
create or replace function public.settle_game(p_game uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  g public.games%rowtype;
  w record;
  b record;
  ws double precision;
  nw record;
  nb record;
begin
  select * into g from public.games where id = p_game for update;
  if not found or not g.rated or g.status <> 'finished' or g.result is null
     or g.white_id is null or g.black_id is null or g.white_delta is not null then
    return false;
  end if;
  -- iki oyuncunun puan satırlarını hep aynı sırayla kilitle (aynı anda biten iki oyunda kilitlenme olmasın)
  perform 1 from public.ratings r
   where r.user_id in (g.white_id, g.black_id) and r.category = g.category
   order by r.user_id for update;
  select * into w from public.rating_now(g.white_id, g.category);
  select * into b from public.rating_now(g.black_id, g.category);
  ws := case g.result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
  select * into nw from public.glicko_rate(w.rating, w.rd, b.rating, b.rd, ws);
  select * into nb from public.glicko_rate(b.rating, b.rd, w.rating, w.rd, 1 - ws);

  insert into public.ratings as r (user_id, category, rating, rd, games, updated_at)
  values (g.white_id, g.category, nw.rating, nw.new_rd, w.games + 1, now())
  on conflict (user_id, category) do update
    set rating = excluded.rating, rd = excluded.rd, games = excluded.games, updated_at = excluded.updated_at;
  insert into public.ratings as r (user_id, category, rating, rd, games, updated_at)
  values (g.black_id, g.category, nb.rating, nb.new_rd, b.games + 1, now())
  on conflict (user_id, category) do update
    set rating = excluded.rating, rd = excluded.rd, games = excluded.games, updated_at = excluded.updated_at;

  update public.games
     set white_rating = w.rating, black_rating = b.rating,
         white_delta = nw.rating - w.rating, black_delta = nb.rating - b.rating
   where id = g.id;
  return true;
end $$;

revoke all on function public.settle_game(uuid) from public, anon, authenticated;
revoke all on function public.rating_now(uuid, text) from public, anon, authenticated;

-- 3. Zamanlanmış temizlik ----------------------------------------------------------
-- Rengin tek başına mat edebilmesi (liveGame.ts canMate): FEN'in taş kısmında şah dışında taşı yoksa ya da
-- yalnızca tek fil/at varsa hayır.
create or replace function public.fen_can_mate(p_fen text, p_color text) returns boolean
language sql immutable set search_path = '' as $$
  with board as (select split_part(p_fen, ' ', 1) as b),
       pieces as (
         select case when p_color = 'w' then regexp_replace(b, '[^PNBRQ]', '', 'g')
                     else regexp_replace(b, '[^pnbrq]', '', 'g') end as p
         from board)
  select not (length(p) = 0 or (length(p) = 1 and lower(p) in ('b', 'n'))) from pieces
$$;

-- Süresi biten / ilk hamleleri 60 sn'de oynanmayan / sırası gelen oyuncusu 5 dk'dır görünmeyen oyunları bitirir
-- (liveGame.ts: NO_START_MS = 60 sn, ABANDON_AUTO_MS = 5 dk, expirePatch). Biten dereceli oyunlar puanlanır;
-- daha önce bitip puanlanamamış (yarıda kalmış) oyunlar da burada tamamlanır. Kaç oyun bittiğini döner.
create or replace function public.sweep_games() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  g public.games%rowtype;
  turn text;
  opp text;
  left_ms double precision;
  seen timestamptz;
  ended integer := 0;
  n integer;
  gid uuid;
begin
  for g in
    select * from public.games where status = 'active' and last_move_at is not null
     order by last_move_at limit 500
     for update skip locked
  loop
    turn := case when g.ply % 2 = 0 then 'w' else 'b' end;
    opp := case when turn = 'w' then 'b' else 'w' end;
    if g.ply < 2 and now() - g.last_move_at >= interval '60 seconds' then
      update public.games set status = 'aborted', termination = 'abort', draw_offer = null, ended_at = now()
       where id = g.id and ply = g.ply and status = 'active';
    else
      left_ms := (case when turn = 'w' then g.white_ms else g.black_ms end)
                 - greatest(0, extract(epoch from (now() - g.last_move_at)) * 1000);
      if left_ms <= 0 then
        update public.games
           set status = 'finished', draw_offer = null, ended_at = now(),
               white_ms = case when turn = 'w' then 0 else white_ms end,
               black_ms = case when turn = 'b' then 0 else black_ms end,
               result = case when public.fen_can_mate(g.fen, opp) then (case when opp = 'w' then '1-0' else '0-1' end) else '1/2-1/2' end,
               termination = case when public.fen_can_mate(g.fen, opp) then 'timeout' else 'timeoutVsInsufficient' end
         where id = g.id and ply = g.ply and status = 'active';
      else
        -- terk: yalnızca "buradayım" diyen (ping atan) oyuncuya uygulanır (liveGame.ts lastSeenMs)
        seen := case when turn = 'w' then g.white_seen_at else g.black_seen_at end;
        if g.ply >= 2 and seen is not null and now() - greatest(seen, g.last_move_at) >= interval '5 minutes' then
          update public.games
             set status = 'finished', draw_offer = null, ended_at = now(), termination = 'abandon',
                 white_ms = case when turn = 'w' then greatest(0, left_ms)::integer else white_ms end,
                 black_ms = case when turn = 'b' then greatest(0, left_ms)::integer else black_ms end,
                 result = case when public.fen_can_mate(g.fen, opp) then (case when opp = 'w' then '1-0' else '0-1' end) else '1/2-1/2' end
           where id = g.id and ply = g.ply and status = 'active';
        else
          continue;
        end if;
      end if;
    end if;
    get diagnostics n = row_count;
    ended := ended + n;
  end loop;

  -- bitmiş ama puanlanmamış dereceli oyunlar (az önce bitenler + bir hata yüzünden yarım kalanlar)
  for gid in
    select id from public.games
     where status = 'finished' and rated and white_delta is null and white_id is not null and black_id is not null
       and result is not null and ended_at > now() - interval '7 days'
     limit 200
  loop
    perform public.settle_game(gid);
  end loop;

  -- 2 dakikadır sormayan eşleşme kuyruğu kayıtları (uygulama 2 sn'de bir sorar)
  delete from public.match_queue where seen_at < now() - interval '2 minutes';
  return ended;
end $$;

revoke all on function public.sweep_games() from public, anon, authenticated;

-- 4. Misafir saklama: misafir ilerlemesi tutulmaz; oyun kayıtları yalnızca kısa süre (adil oyun / bildirimler için).
--  * 7 gündür giriş yapmayan ve süren oyunu olmayan misafir hesaplar silinir (profil zincirleme gider,
--    oyunlarda oyuncu alanı boşalır).
--  * İki oyuncusu da silinmiş oyunlar ve misafirle oynanmış, 30 günden eski, bildirilmemiş puansız oyunlar silinir.
create or replace function public.cleanup_guests() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  delete from auth.users u
   where u.is_anonymous
     and coalesce(u.last_sign_in_at, u.created_at) < now() - interval '7 days'
     and not exists (select 1 from public.games g
                      where g.status in ('waiting', 'active') and (g.white_id = u.id or g.black_id = u.id));
  get diagnostics n = row_count;

  -- rövanş bağlantısı (rematch_id) silinen oyuna işaret ediyorsa boşalır (on delete set null)
  delete from public.games g
   where g.status in ('finished', 'aborted')
     and ((g.white_id is null and g.black_id is null)
          or (not g.rated and (g.white_id is null or g.black_id is null)
              and coalesce(g.ended_at, g.created_at) < now() - interval '30 days'))
     and not exists (select 1 from public.reports r where r.game_id = g.id);
  return n;
end $$;

revoke all on function public.cleanup_guests() from public, anon, authenticated;

-- Zamanlama (aynı adla yeniden çalıştırmak işi günceller)
select cron.schedule('pawnup-sweep-games', '* * * * *', 'select public.sweep_games()');
select cron.schedule('pawnup-cleanup-guests', '30 3 * * *', 'select public.cleanup_guests()');
