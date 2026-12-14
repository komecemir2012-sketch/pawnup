-- 1.3.3. Önce bu migration, sonra live-game, son olarak istemciler.
-- İstemcilerin oyun sırası değişmeden gelen sohbet/teklif/sonuçları da sıralayabilmesi için.
alter table public.games add column revision bigint not null default 0;

create function public.live_advance_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.white_seen_at := greatest(old.white_seen_at, new.white_seen_at);
  new.black_seen_at := greatest(old.black_seen_at, new.black_seen_at);
  return new;
end $$;
create trigger live_revision before update on public.games
for each row execute function public.live_advance_revision();

-- _shared/glicko1.ts ile aynı kategori sırası, RD yaşlanması ve Glicko-1.
-- İki oyuncunun hesaplaması aynı kilitli puan kümesi üzerinden yapılır.
create function public.live_rating_at(p_user uuid, p_category text, p_now timestamptz,
  out points double precision, out deviation double precision)
language plpgsql stable set search_path = '' as $$
declare
  r public.ratings;
  cats constant text[] := array['bullet','blitz','rapid'];
begin
  select * into strict r from public.ratings where user_id = p_user and category = p_category;
  if r.games = 0 then
    select rating into points from public.ratings
    where user_id = p_user and games > 0
    order by abs(array_position(cats,category) - array_position(cats,p_category)),
             array_position(cats,category) desc limit 1;
    points := coalesce(points, r.rating);
    deviation := 350;
  else
    points := r.rating;
    deviation := least(350, sqrt(r.rd::double precision ^ 2 +
      324 * greatest(0, extract(epoch from p_now - r.updated_at) / 86400)));
  end if;
end $$;

create function public.live_rate_one(points double precision, deviation double precision,
  other_points double precision, other_deviation double precision, score double precision,
  out new_rating double precision, out new_rd double precision)
language plpgsql immutable strict set search_path = '' as $$
declare
  q constant double precision := ln(10::double precision) / 400;
  g constant double precision := 1 / sqrt(1 + 3 * (q * other_deviation / pi()) ^ 2);
  expected constant double precision := 1 / (1 + power(10::double precision, -g * (points - other_points) / 400));
  denom constant double precision := 1 / (deviation ^ 2) + (q * g) ^ 2 * expected * (1 - expected);
begin
  new_rating := greatest(100, points + q / denom * g * (score - expected));
  new_rd := least(350, greatest(45, sqrt(1 / denom)));
end $$;

-- Tek işlemde oyun sonucu ve her iki puan. Aynı sonuç tekrar yollanırsa ikinci yazım olmaz.
-- p_patch yalnız sunucudaki satranç motorundan veya aşağıdaki zamanlayıcıdan gelir.
create function public.live_finish(p_id uuid, p_ply int, p_patch jsonb, p_seen timestamptz, p_draw text)
returns setof public.games language plpgsql set search_path = '' as $$
declare
  g public.games;
  f public.games;
  w record;
  b record;
  next_w record;
  next_b record;
  score double precision;
  ts timestamptz;
begin
  select * into g from public.games where id = p_id and ply = p_ply and status = 'active' for update;
  if not found then return; end if;
  -- Bir ping ya da teklif iptali, eski bir terk/beraberlik talebinin önüne geçmiş olabilir.
  if p_patch->>'termination' = 'abandon' and
      (case when g.ply % 2 = 0 then g.white_seen_at else g.black_seen_at end) is distinct from p_seen then return; end if;
  if p_patch->>'termination' = 'agreement' and g.draw_offer is distinct from p_draw then return; end if;
  f := jsonb_populate_record(g, p_patch);
  if f.status <> 'finished' or f.result is null or f.ended_at is null then
    raise exception 'Invalid finish';
  end if;
  if g.rated and g.white_id is not null and g.black_id is not null then
    -- İki farklı maçta aynı oyuncular ters renklerde olsa da kilit sırası değişmez.
    perform 1 from public.ratings where user_id in (g.white_id, g.black_id)
      order by user_id, category for update;
    ts := clock_timestamp();
    select * into w from public.live_rating_at(g.white_id, g.category, ts);
    select * into b from public.live_rating_at(g.black_id, g.category, ts);
    score := case f.result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    select * into next_w from public.live_rate_one(w.points,w.deviation,b.points,b.deviation,score);
    select * into next_b from public.live_rate_one(b.points,b.deviation,w.points,w.deviation,1-score);
    update public.ratings set rating = next_w.new_rating, rd = next_w.new_rd, games = games+1, updated_at = ts
      where user_id = g.white_id and category = g.category;
    if not found then raise exception 'Missing white rating'; end if;
    update public.ratings set rating = next_b.new_rating, rd = next_b.new_rd, games = games+1, updated_at = ts
      where user_id = g.black_id and category = g.category;
    if not found then raise exception 'Missing black rating'; end if;
    g.white_rating := w.points;
    g.black_rating := b.points;
    g.white_delta := next_w.new_rating - w.points;
    g.black_delta := next_b.new_rating - b.points;
  end if;
  return query update public.games set
    status = 'finished', result = f.result, termination = f.termination, ended_at = f.ended_at,
    moves = f.moves, fen = f.fen, ply = f.ply, draw_offer = null, last_move_at = f.last_move_at,
    white_ms = f.white_ms, black_ms = f.black_ms,
    white_rating = g.white_rating, black_rating = g.black_rating,
    white_delta = g.white_delta, black_delta = g.black_delta
    where id = p_id returning *;
end $$;

-- Aynı kural hem istemciler sweep istediğinde hem de kimse bağlı değilken çalışır.
-- Son hamle FEN'indeki taşlar _shared/liveGame.ts canMate ile aynı biçimde sayılır.
create function public.live_expire() returns integer language plpgsql set search_path = '' as $$
declare
  g public.games;
  ts timestamptz := clock_timestamp();
  white_turn boolean;
  seen timestamptz;
  left_ms int;
  pieces text;
  can_win boolean;
  ended int := 0;
begin
  if not pg_try_advisory_xact_lock(133, 20261213) then return 0; end if;
  for g in
    select * from public.games where status = 'active' and last_move_at is not null and (
      (ply < 2 and last_move_at <= ts - interval '60 seconds')
      or last_move_at + (case when ply % 2 = 0 then white_ms else black_ms end) * interval '1 ms' <= ts
      or (ply >= 2 and last_move_at <= ts - interval '5 minutes'
        and (case when ply % 2 = 0 then white_seen_at else black_seen_at end) <= ts - interval '5 minutes')
    ) order by last_move_at, id limit 200 for update skip locked
  loop
    begin
      if g.ply < 2 and g.last_move_at <= ts - interval '60 seconds' then
        update public.games set status='aborted', termination='abort', draw_offer=null, ended_at=ts where id=g.id;
      else
        white_turn := g.ply % 2 = 0;
        seen := case when white_turn then g.white_seen_at else g.black_seen_at end;
        left_ms := greatest(0, (case when white_turn then g.white_ms else g.black_ms end)
          - floor(extract(epoch from ts - g.last_move_at) * 1000))::int;
        pieces := regexp_replace(split_part(g.fen, ' ', 1),
          case when white_turn then '[^pqnbr]' else '[^PQNBR]' end, '', 'g');
        can_win := length(pieces) >= 2 or pieces ~ '[pqrPQR]';
        perform 1 from public.live_finish(g.id, g.ply, jsonb_build_object(
          'status', 'finished', 'ended_at', ts,
          'termination', case when left_ms > 0 then 'abandon' when can_win then 'timeout' else 'timeoutVsInsufficient' end,
          'result', case when not can_win then '1/2-1/2' when white_turn then '0-1' else '1-0' end,
          'white_ms', case when white_turn then left_ms else g.white_ms end,
          'black_ms', case when white_turn then g.black_ms else left_ms end
        ), seen, g.draw_offer);
      end if;
      if found then ended := ended + 1; end if;
    exception when others then
      -- Sorunlu tek maç tüm taramayı geri almasın. Sonraki turda yeniden denenecek.
      raise warning 'live_expire game % failed: %', g.id, sqlstate;
    end;
  end loop;
  return ended;
end $$;

revoke all on function public.live_advance_revision(), public.live_rating_at(uuid,text,timestamptz),
  public.live_rate_one(float8,float8,float8,float8,float8), public.live_finish(uuid,int,jsonb,timestamptz,text),
  public.live_expire() from public, anon, authenticated;
grant execute on function public.live_rating_at(uuid,text,timestamptz),
  public.live_rate_one(float8,float8,float8,float8,float8), public.live_finish(uuid,int,jsonb,timestamptz,text),
  public.live_expire() to service_role;

create extension if not exists pg_cron;
select cron.schedule('pawnup-live-expire', '* * * * *', 'select public.live_expire()');
