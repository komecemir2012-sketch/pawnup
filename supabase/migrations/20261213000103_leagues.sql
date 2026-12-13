-- PawnUp 1.4.0: haftalık ligler (2026-12-13). Tekrar çalıştırılabilir (idempotent).
-- Kurallar supabase/functions/_shared/leagues.ts ile aynı (değişirse ikisi birlikte):
--   hafta Pazartesi 00:00 Europe/Istanbul; puan = dereceli çevrimiçi oyunda galibiyet 3, beraberlik 1;
--   aynı kademede en çok 30 kişilik gruplar; hafta sonunda ilk min(5, max(1, n/3)) (puanı > 0) çıkar,
--   son (n < 6 ise 0, değilse min(5, n/3)) iner. Kademeler 0..5 = bronze, silver, gold, platinum, diamond, champion.

create table if not exists public.league_members (
  week       date        not null,
  user_id    uuid        not null references public.profiles (id) on delete cascade,
  tier       smallint    not null default 0 check (tier between 0 and 5),
  grp        integer     not null,
  joined_at  timestamptz not null default now(),
  -- hafta kapanınca league_rollover yazar
  points     integer,
  wins       integer,
  final_rank integer,
  next_tier  smallint check (next_tier between 0 and 5),
  primary key (week, user_id)
);
create index if not exists league_members_group on public.league_members (week, tier, grp);
create index if not exists league_members_open on public.league_members (week) where next_tier is null;

alter table public.league_members enable row level security;
drop policy if exists "kendi lig kayıtlarını gör" on public.league_members;
create policy "kendi lig kayıtlarını gör" on public.league_members
  for select to authenticated using (user_id = (select auth.uid()));
-- Yazma yalnızca aşağıdaki security definer fonksiyonlarla.

-- İçinde bulunulan haftanın ilk günü
create or replace function public.league_current_week() returns date
language sql stable set search_path = '' as $$
  select (date_trunc('week', now() at time zone 'Europe/Istanbul'))::date
$$;

-- Bir oyuncunun o haftaki lig puanı (bitmiş dereceli oyunlardan)
create or replace function public.league_points(p_user uuid, p_week date)
returns table (points integer, wins integer, draws integer, losses integer, games integer)
language sql stable security definer set search_path = '' as $$
  with g as (
    select case
             when x.result = '1/2-1/2' then 'd'
             when (x.result = '1-0') = (x.white_id = p_user) then 'w'
             else 'l'
           end as o
      from public.games x
     where x.status = 'finished' and x.rated and x.result in ('1-0', '0-1', '1/2-1/2')
       and (x.white_id = p_user or x.black_id = p_user)
       and x.ended_at >= (p_week::timestamp at time zone 'Europe/Istanbul')
       and x.ended_at <  ((p_week + 7)::timestamp at time zone 'Europe/Istanbul')
  )
  select (3 * count(*) filter (where o = 'w') + count(*) filter (where o = 'd'))::integer,
         (count(*) filter (where o = 'w'))::integer,
         (count(*) filter (where o = 'd'))::integer,
         (count(*) filter (where o = 'l'))::integer,
         count(*)::integer
    from g
$$;
revoke all on function public.league_points(uuid, date) from public, anon, authenticated;

-- Biten haftaları kapatır: sıralar, yükselme/düşme yazar. pg_cron Pazartesi 00:05'te çağırır;
-- ayrıca league_standings de (cron çalışmadıysa) kapanmamış eski hafta görürse çağırır.
create or replace function public.league_rollover() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  cur date := public.league_current_week();
  n_done integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('pawnup.league_rollover'));
  with scored as (
    select m.week, m.user_id, m.tier, m.grp, m.joined_at, p.points, p.wins
      from public.league_members m
      cross join lateral public.league_points(m.user_id, m.week) p
     where m.week < cur and m.next_tier is null
  ),
  ranked as (
    select s.*,
           row_number() over (partition by s.week, s.tier, s.grp
                              order by s.points desc, s.wins desc, s.joined_at, s.user_id)::integer as rk,
           count(*) over (partition by s.week, s.tier, s.grp)::integer as n
      from scored s
  ),
  decided as (
    select r.*,
           case when r.n <= 0 then 0 else greatest(1, least(5, r.n / 3)) end as up_n,
           case when r.n < 6 then 0 else least(5, r.n / 3) end as down_n
      from ranked r
  )
  update public.league_members m
     set points = d.points,
         wins = d.wins,
         final_rank = d.rk,
         next_tier = case
                       when d.rk <= d.up_n and d.points > 0 and d.tier < 5 then d.tier + 1
                       when d.rk > d.n - d.down_n and d.tier > 0 and d.rk > d.up_n then d.tier - 1
                       else d.tier
                     end
    from decided d
   where m.week = d.week and m.user_id = d.user_id;
  get diagnostics n_done = row_count;
  -- 12 haftadan eski kayıtlar gereksiz
  delete from public.league_members where week < cur - 84;
  return n_done;
end $$;
revoke all on function public.league_rollover() from public, anon, authenticated;

-- Bu haftanın grubum: gerekirse önce lige katılır (kademe = önceki haftanın sonucu), sonra grubu sıralı döner.
create or replace function public.league_standings()
returns table (week date, tier smallint, grp integer, rank integer, user_id uuid, username text,
               points integer, wins integer, draws integer, losses integer, games integer, is_me boolean,
               ends_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  cur date := public.league_current_week();
  my_tier smallint;
  my_grp integer;
begin
  if me is null then return; end if;
  if exists (select 1 from public.profiles where id = me and is_guest) then return; end if;

  if exists (select 1 from public.league_members where league_members.week < cur and next_tier is null) then
    perform public.league_rollover();
  end if;

  select m.tier, m.grp into my_tier, my_grp from public.league_members m where m.week = cur and m.user_id = me;
  if my_tier is null then
    select coalesce(m.next_tier, m.tier) into my_tier
      from public.league_members m where m.user_id = me and m.week < cur order by m.week desc limit 1;
    my_tier := coalesce(my_tier, 0);
    -- aynı kademeye aynı anda katılan iki kişi aynı boş yere sığmaya çalışmasın
    perform pg_advisory_xact_lock(hashtext('pawnup.league_join.' || cur::text || '.' || my_tier::text));
    select m.grp into my_grp from public.league_members m
     where m.week = cur and m.tier = my_tier group by m.grp having count(*) < 30 order by m.grp limit 1;
    if my_grp is null then
      select coalesce(max(m.grp), 0) + 1 into my_grp from public.league_members m where m.week = cur and m.tier = my_tier;
    end if;
    insert into public.league_members (week, user_id, tier, grp) values (cur, me, my_tier, my_grp)
    on conflict on constraint league_members_pkey do nothing;
    select m.tier, m.grp into my_tier, my_grp from public.league_members m where m.week = cur and m.user_id = me;
  end if;

  return query
    with s as (
      select m.user_id, p.username, m.joined_at, lp.points, lp.wins, lp.draws, lp.losses, lp.games
        from public.league_members m
        join public.profiles p on p.id = m.user_id
        cross join lateral public.league_points(m.user_id, cur) lp
       where m.week = cur and m.tier = my_tier and m.grp = my_grp
    )
    select cur, my_tier, my_grp,
           (row_number() over (order by s.points desc, s.wins desc, s.joined_at, s.user_id))::integer,
           s.user_id, s.username, s.points, s.wins, s.draws, s.losses, s.games, s.user_id = me,
           ((cur + 7)::timestamp at time zone 'Europe/Istanbul')
      from s
     order by 4;
end $$;
revoke all on function public.league_standings() from public, anon;
grant execute on function public.league_standings() to authenticated;

-- Geçen haftanın sonucum (lig ekranında "geçen hafta yükseldin/düştün")
create or replace function public.league_last_result()
returns table (week date, tier smallint, final_rank integer, points integer, next_tier smallint)
language sql stable security definer set search_path = '' as $$
  select m.week, m.tier, m.final_rank, m.points, m.next_tier
    from public.league_members m
   where m.user_id = (select auth.uid()) and m.week < public.league_current_week() and m.next_tier is not null
   order by m.week desc limit 1
$$;
revoke all on function public.league_last_result() from public, anon;
grant execute on function public.league_last_result() to authenticated;

-- Haftalık kapanış: Pazar 21:05 UTC = Pazartesi 00:05 İstanbul (yaz saati yok)
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('pawnup-league-rollover', '5 21 * * 0', $$select public.league_rollover()$$);
