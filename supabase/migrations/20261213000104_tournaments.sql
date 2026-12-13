-- PawnUp 1.5.0: arena turnuvaları.
-- Kurallar `supabase/functions/_shared/tournament.ts` (ARENA, ARENA_SCHEDULE) ile aynı olmalı; tests/tournament.test.ts denetler.
-- Katılma / ayrılma: istemcinin çağırdığı security definer fonksiyonlar. Eşleşme: live-game `op: tseek` → tournament_seek
-- (yalnızca service_role). Puan: oyun bitince tetikleyici (live-game'in puan hesabına dokunmaz). Düzenli turnuvalar pg_cron ile.
-- Tekrar çalıştırılabilir (if not exists / or replace).

create extension if not exists pg_cron;

create table if not exists public.tournaments (
  id            uuid primary key default gen_random_uuid(),
  slot_key      text unique,                        -- düzenli turnuvanın yuvası: 'arena-2026-12-13T20'
  kind          text not null default 'arena' check (kind in ('arena')),
  tc            text not null,                      -- '3+0' …
  category      text not null check (category in ('bullet', 'blitz', 'rapid')),
  initial_ms    integer not null check (initial_ms > 0),
  increment_ms  integer not null default 0 check (increment_ms >= 0),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  created_at    timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists tournaments_time on public.tournaments (ends_at desc, starts_at);

create table if not exists public.tournament_players (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  score         integer not null default 0,
  games         integer not null default 0,
  wins          integer not null default 0,
  draws         integer not null default 0,
  losses        integer not null default 0,
  streak        integer not null default 0,         -- üst üste galibiyet (≥ 2 → "ateş", puan × 2)
  rating        real not null default 1500,         -- katılırken o türdeki puan (gösterim)
  active        boolean not null default true,      -- false: ayrıldı / ara verdi (eşleşmez, puanı durur)
  last_opponent uuid,
  joined_at     timestamptz not null default now(),
  primary key (tournament_id, user_id)
);
create index if not exists tournament_players_user on public.tournament_players (user_id);

-- Turnuva eşleşme kuyruğu (genel match_queue'dan ayrı): kullanıcı başına tek kayıt
create table if not exists public.tournament_queue (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  rating        real not null,
  created_at    timestamptz not null default now(),
  seen_at       timestamptz not null default now()
);

alter table public.games add column if not exists tournament_id uuid references public.tournaments (id) on delete set null;
create index if not exists games_tournament on public.games (tournament_id, ended_at desc) where tournament_id is not null;

alter table public.tournaments enable row level security;
alter table public.tournament_players enable row level security;
alter table public.tournament_queue enable row level security;

drop policy if exists "turnuvalar herkese açık" on public.tournaments;
create policy "turnuvalar herkese açık" on public.tournaments for select using (true);
drop policy if exists "turnuva sıralaması herkese açık" on public.tournament_players;
create policy "turnuva sıralaması herkese açık" on public.tournament_players for select using (true);
-- tournament_queue: politika yok → yalnızca service_role / security definer fonksiyonlar

-- Katıl (ya da ara verdikten sonra geri dön). Dönüş: 'joined' | 'guest' | 'finished' | 'notFound'
create or replace function public.tournament_join(p_tournament uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  t public.tournaments%rowtype;
  r real;
begin
  if me is null then return 'guest'; end if;
  if exists (select 1 from public.profiles where id = me and is_guest) then return 'guest'; end if;
  select * into t from public.tournaments where id = p_tournament;
  if not found then return 'notFound'; end if;
  if t.ends_at <= now() then return 'finished'; end if;
  select rt.rating into r from public.ratings rt where rt.user_id = me and rt.category = t.category;
  insert into public.tournament_players (tournament_id, user_id, rating)
  values (p_tournament, me, coalesce(r, 1500))
  on conflict (tournament_id, user_id) do update set active = true;
  return 'joined';
end $$;
revoke all on function public.tournament_join(uuid) from public, anon;
grant execute on function public.tournament_join(uuid) to authenticated;

-- Ayrıl / ara ver: puan kalır, eşleşme durur
create or replace function public.tournament_leave(p_tournament uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return false; end if;
  update public.tournament_players set active = false where tournament_id = p_tournament and user_id = me;
  delete from public.tournament_queue where user_id = me;
  return true;
end $$;
revoke all on function public.tournament_leave(uuid) from public, anon;
grant execute on function public.tournament_leave(uuid) to authenticated;

-- Turnuva eşleşmesi (match_seek gibi, turnuvaya özel). Dönüş: oyun kimliği ya da (kuyrukta beklerken) null.
-- Sabitler: ARENA.pairingCutoffMs = 30 sn, queueFreshMs = 10 sn, rematchAvoidMs = 15 sn.
create or replace function public.tournament_seek(p_user uuid, p_tournament uuid, p_rating real) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  t public.tournaments%rowtype;
  me public.tournament_players%rowtype;
  existing uuid;
  opp public.tournament_queue%rowtype;
  gid uuid;
  me_white boolean := random() < 0.5;
begin
  perform pg_advisory_xact_lock(hashtext('pawnup-tour:' || p_tournament));
  select * into t from public.tournaments where id = p_tournament;
  select * into me from public.tournament_players where tournament_id = p_tournament and user_id = p_user;
  if t.id is null or me.user_id is null or not me.active
     or now() < t.starts_at or now() > t.ends_at - interval '30 seconds' then
    delete from public.tournament_queue where user_id = p_user;
    return null;
  end if;

  -- Süren bir oyunu varsa onu döndür
  select g.id into existing from public.games g
   where g.status = 'active' and (g.white_id = p_user or g.black_id = p_user)
   order by g.created_at desc limit 1;
  if existing is not null then
    delete from public.tournament_queue where user_id = p_user;
    return existing;
  end if;

  -- Rakip: aynı turnuvanın kuyruğunda, taze, aktif; son rakip ancak 15 sn bekledikten sonra; puanca en yakın
  select q.* into opp from public.tournament_queue q
    join public.tournament_players p on p.tournament_id = q.tournament_id and p.user_id = q.user_id and p.active
   where q.tournament_id = p_tournament and q.user_id <> p_user
     and q.seen_at > now() - interval '10 seconds'
     and (me.last_opponent is distinct from q.user_id or q.created_at < now() - interval '15 seconds')
     and (p.last_opponent is distinct from p_user or q.created_at < now() - interval '15 seconds')
   order by abs(q.rating - p_rating), q.created_at
   limit 1;

  if not found then
    insert into public.tournament_queue as m (user_id, tournament_id, rating, created_at, seen_at)
    values (p_user, p_tournament, p_rating, now(), now())
    on conflict (user_id) do update set
      rating = excluded.rating, seen_at = now(),
      created_at = case when m.tournament_id = excluded.tournament_id then m.created_at else now() end,
      tournament_id = excluded.tournament_id;
    return null;
  end if;

  delete from public.tournament_queue where user_id in (p_user, opp.user_id);
  insert into public.games (white_id, black_id, category, rated, initial_ms, increment_ms, white_ms, black_ms,
                            status, last_move_at, white_rating, black_rating, tournament_id)
  values (case when me_white then p_user else opp.user_id end,
          case when me_white then opp.user_id else p_user end,
          t.category, true, t.initial_ms, t.increment_ms, t.initial_ms, t.initial_ms, 'active', now(),
          case when me_white then p_rating else opp.rating end,
          case when me_white then opp.rating else p_rating end,
          p_tournament)
  returning id into gid;
  update public.tournament_players set last_opponent = opp.user_id where tournament_id = p_tournament and user_id = p_user;
  update public.tournament_players set last_opponent = p_user where tournament_id = p_tournament and user_id = opp.user_id;
  return gid;
end $$;
revoke all on function public.tournament_seek(uuid, uuid, real) from public, anon, authenticated;

-- Oyun bitince turnuva puanı: galibiyet 2, beraberlik 1, yenilgi 0; seri ≥ 2 iken × 2 (ARENA.fireAfter).
-- Tek UPDATE ile (satır kilidi): aynı anda biten iki oyun puanı kaybettirmez. Bitişten önce başlayan oyunlar sayılır.
create or replace function public.tournament_on_game_end() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  t_start timestamptz;
  t_end timestamptz;
  pid uuid;
  outcome text;
  pts integer;
begin
  select starts_at, ends_at into t_start, t_end from public.tournaments where id = new.tournament_id;
  if t_end is null or new.created_at > t_end or new.result is null then return new; end if;
  foreach pid in array array[new.white_id, new.black_id] loop
    continue when pid is null;
    outcome := case
      when new.result = '1/2-1/2' then 'draw'
      when (new.result = '1-0') = (pid = new.white_id) then 'win'
      else 'loss' end;
    pts := case outcome when 'win' then 2 when 'draw' then 1 else 0 end;
    update public.tournament_players set
      score  = score + case when streak >= 2 then pts * 2 else pts end,
      streak = case when outcome = 'win' then streak + 1 else 0 end,
      games  = games + 1,
      wins   = wins + (outcome = 'win')::int,
      draws  = draws + (outcome = 'draw')::int,
      losses = losses + (outcome = 'loss')::int
    where tournament_id = new.tournament_id and user_id = pid;
  end loop;
  return new;
end $$;
revoke all on function public.tournament_on_game_end() from public, anon, authenticated;

drop trigger if exists games_tournament_score on public.games;
create trigger games_tournament_score
  after update of status on public.games
  for each row
  when (new.status = 'finished' and old.status is distinct from 'finished' and new.tournament_id is not null)
  execute function public.tournament_on_game_end();

-- Düzenli turnuvalar: her saat başı 45 dk; süre kontrolü UTC saat % 4 → 3+0, 3+2, 5+0, 10+0 (ARENA_SCHEDULE).
-- 24 saat ilerisi hazır tutulur. Biten turnuvaların kuyruk kayıtları ve 30 günden eski turnuvalar temizlenir.
create or replace function public.tournament_schedule() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  base timestamptz := date_trunc('hour', now());
  h integer;
  s timestamptz;
  tc text;
  init integer;
  inc integer;
  est integer;
  added integer := 0;
  rotation text[] := array['3+0', '3+2', '5+0', '10+0'];
begin
  for h in 0..24 loop
    s := base + make_interval(hours => h);
    continue when s + interval '45 minutes' <= now();
    tc := rotation[(extract(hour from s at time zone 'UTC')::int % 4) + 1];
    init := split_part(tc, '+', 1)::int * 60000;
    inc := split_part(tc, '+', 2)::int * 1000;
    est := init + 40 * inc;
    insert into public.tournaments (slot_key, tc, category, initial_ms, increment_ms, starts_at, ends_at)
    values ('arena-' || to_char(s at time zone 'UTC', 'YYYY-MM-DD"T"HH24'), tc,
            case when est < 180000 then 'bullet' when est < 600000 then 'blitz' else 'rapid' end,
            init, inc, s, s + interval '45 minutes')
    on conflict (slot_key) do nothing;
    if found then added := added + 1; end if;
  end loop;
  delete from public.tournament_queue q using public.tournaments t where t.id = q.tournament_id and t.ends_at < now();
  delete from public.tournaments where ends_at < now() - interval '30 days';
  return added;
end $$;
revoke all on function public.tournament_schedule() from public, anon, authenticated;

-- 10 dakikada bir (aynı adla yeniden çalıştırılırsa iş güncellenir)
select cron.schedule('pawnup-tournament-schedule', '*/10 * * * *', $$select public.tournament_schedule()$$);
select public.tournament_schedule();
