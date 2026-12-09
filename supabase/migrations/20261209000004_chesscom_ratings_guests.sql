-- PawnUp çevrimiçi: chess.com gibi puanlar + misafirler (Emir, 2026-12-09)
--  * Süre türleri Bullet / Blitz / Rapid (eski "classical" kalktı; eski oyun kayıtlarında kalabilir)
--  * Glicko-1 (live-game fonksiyonu hesaplar); başlangıç puanı kayıtta seçilen seviyeden: 400 / 800 / 1200 / 1600
--  * Misafir (Supabase anonim) hesaplar: çevrimiçi ve botlarla oynar, oyunları puansızdır, puan satırı yoktur

-- Profilde misafir işareti
alter table public.profiles add column is_guest boolean not null default false;
update public.profiles p set is_guest = true from auth.users u where u.id = p.id and u.is_anonymous;

-- Puan türleri: classical → bullet (yeni tür, oyunu yok); misafirlerin puan satırları silinir
alter table public.ratings drop constraint if exists ratings_category_check;
update public.ratings set category = 'bullet', rating = 800, rd = 350, vol = 0.06, games = 0 where category = 'classical';
delete from public.ratings r using public.profiles p where p.id = r.user_id and p.is_guest;
alter table public.ratings add constraint ratings_category_check check (category in ('bullet', 'blitz', 'rapid'));
alter table public.ratings alter column rating set default 800;
-- Glicko-1'de oynaklık yok; sütun eski sürümlerle uyum için kalır

alter table public.games drop constraint if exists games_category_check;
alter table public.games add constraint games_category_check check (category in ('bullet', 'blitz', 'rapid', 'classical'));

delete from public.match_queue;
alter table public.match_queue drop constraint if exists match_queue_category_check;
alter table public.match_queue add constraint match_queue_category_check check (category in ('bullet', 'blitz', 'rapid'));
alter table public.match_queue add column guest boolean not null default false;

-- Kayıt: profil + (misafir değilse) seçilen seviyeden üç puan satırı
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  start real := case new.raw_user_meta_data ->> 'level'
                  when 'new' then 400 when 'beginner' then 800
                  when 'intermediate' then 1200 when 'advanced' then 1600 else 800 end;
begin
  insert into public.profiles (id, username, is_guest)
  values (new.id, new.raw_user_meta_data ->> 'username', coalesce(new.is_anonymous, false));
  if not coalesce(new.is_anonymous, false) then
    insert into public.ratings (user_id, category, rating)
    values (new.id, 'bullet', start), (new.id, 'blitz', start), (new.id, 'rapid', start);
  end if;
  return new;
end $$;

-- Eşleşme: misafir ya da misafirle eşleşen oyun puansızdır (yalnızca iki hesaplı oyuncu arasında puanlı)
drop function if exists public.match_seek(uuid, integer, integer, text, real, real);
create function public.match_seek(p_user uuid, p_initial integer, p_increment integer, p_category text, p_rating real, p_rd real, p_guest boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  existing uuid;
  opp public.match_queue%rowtype;
  gid uuid;
  is_rated boolean;
  me_white boolean := random() < 0.5;
begin
  perform pg_advisory_xact_lock(hashtext('pawnup-match:' || p_initial || '+' || p_increment));

  select g.id into existing from public.games g
   where g.status = 'active' and (g.white_id = p_user or g.black_id = p_user)
   order by g.created_at desc limit 1;
  if existing is not null then
    delete from public.match_queue where user_id = p_user;
    return existing;
  end if;

  -- Puan aralığı beklendikçe genişler: 150 + saniye başına 20 (en çok 1000)
  select q.* into opp from public.match_queue q
   where q.user_id <> p_user
     and q.initial_ms = p_initial and q.increment_ms = p_increment
     and q.seen_at > now() - interval '10 seconds'
     and abs(q.rating - p_rating) <= least(1000, 150 + 20 * extract(epoch from (now() - q.created_at)))
   order by q.created_at
   limit 1;

  if not found then
    insert into public.match_queue as m (user_id, category, initial_ms, increment_ms, rating, guest, created_at, seen_at)
    values (p_user, p_category, p_initial, p_increment, p_rating, p_guest, now(), now())
    on conflict (user_id) do update set
      category = excluded.category, rating = excluded.rating, guest = excluded.guest, seen_at = now(),
      created_at = case when m.initial_ms = excluded.initial_ms and m.increment_ms = excluded.increment_ms
                        then m.created_at else now() end,
      initial_ms = excluded.initial_ms, increment_ms = excluded.increment_ms;
    return null;
  end if;

  is_rated := not (p_guest or opp.guest);
  delete from public.match_queue where user_id in (p_user, opp.user_id);
  insert into public.games (white_id, black_id, category, rated, initial_ms, increment_ms, white_ms, black_ms,
                            status, last_move_at, white_rating, black_rating)
  values (case when me_white then p_user else opp.user_id end,
          case when me_white then opp.user_id else p_user end,
          p_category, is_rated, p_initial, p_increment, p_initial, p_initial, 'active', now(),
          case when not is_rated then null when me_white then p_rating else opp.rating end,
          case when not is_rated then null when me_white then opp.rating else p_rating end)
  returning id into gid;
  return gid;
end $$;
revoke all on function public.match_seek(uuid, integer, integer, text, real, real, boolean) from public, anon, authenticated;

-- İstemci profilinde yalnızca kullanıcı adını değiştirebilir (misafir işaretini değil)
revoke update on public.profiles from authenticated;
grant update (username) on public.profiles to authenticated;
