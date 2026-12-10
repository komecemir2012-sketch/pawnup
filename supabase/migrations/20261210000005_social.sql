-- PawnUp çevrimiçi: rövanş, arkadaşlar, arkadaşa meydan okuma, liderlik tablosu (2026-12-10)
-- Yazma yine yalnızca live-game Edge Function'ından (service_role) ya da aşağıdaki security definer
-- fonksiyonlardan yapılır; istemcinin tablolara doğrudan yazma izni yoktur.

-- Rövanş ve meydan okuma alanları ------------------------------------------------------
alter table public.games
  add column rematch_offer text check (rematch_offer in ('w', 'b', 'no')),   -- 'no' = rakip reddetti
  add column rematch_id    uuid references public.games (id) on delete set null,
  add column challenged_id uuid references public.profiles (id) on delete cascade;

create index games_challenged on public.games (challenged_id) where status = 'waiting';

-- Bekleyen oyunu oyuncular ve meydan okunan kişi görür (Realtime de bu politikaya uyar)
drop policy "oyunlar izlenebilir" on public.games;
create policy "oyunlar izlenebilir" on public.games
  for select using (status <> 'waiting'
                    or white_id = (select auth.uid())
                    or black_id = (select auth.uid())
                    or challenged_id = (select auth.uid()));

-- Arkadaşlar ------------------------------------------------------------------------------
-- Bir satır = bir istek (user_id → friend_id). Kabul edilince status = 'accepted'. İki yönlü tek satır.
create table public.friendships (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  friend_id  uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create unique index friendships_pair on public.friendships (least(user_id, friend_id), greatest(user_id, friend_id));
create index friendships_friend on public.friendships (friend_id);

alter table public.friendships enable row level security;
create policy "kendi arkadaşlıklarını gör" on public.friendships
  for select to authenticated using (user_id = (select auth.uid()) or friend_id = (select auth.uid()));

-- İki kişi arkadaş mı? (Edge Function meydan okumada sorar)
create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f
                  where f.status = 'accepted'
                    and ((f.user_id = a and f.friend_id = b) or (f.user_id = b and f.friend_id = a)))
$$;
revoke all on function public.are_friends(uuid, uuid) from public, anon, authenticated;

-- İstek gönder (kullanıcı adıyla). Karşı taraf zaten istek gönderdiyse doğrudan kabul edilir.
-- Dönüş: 'sent' | 'accepted' | 'already' | 'notFound' | 'self' | 'guest'
create function public.friend_request(p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  other uuid;
  existing public.friendships%rowtype;
begin
  if me is null then return 'guest'; end if;
  if exists (select 1 from public.profiles where id = me and is_guest) then return 'guest'; end if;
  select id into other from public.profiles where lower(username) = lower(p_username) and not is_guest;
  if other is null then return 'notFound'; end if;
  if other = me then return 'self'; end if;
  select * into existing from public.friendships
   where (user_id = me and friend_id = other) or (user_id = other and friend_id = me);
  if found then
    if existing.status = 'accepted' or existing.user_id = me then return 'already'; end if;
    update public.friendships set status = 'accepted' where user_id = other and friend_id = me;
    return 'accepted';
  end if;
  insert into public.friendships (user_id, friend_id) values (me, other);
  return 'sent';
end $$;
revoke all on function public.friend_request(text) from public, anon;
grant execute on function public.friend_request(text) to authenticated;

-- Gelen isteği kabul et / reddet
create function public.friend_respond(p_other uuid, p_accept boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if p_accept then
    update public.friendships set status = 'accepted'
     where user_id = p_other and friend_id = me and status = 'pending';
  else
    delete from public.friendships where user_id = p_other and friend_id = me and status = 'pending';
  end if;
  return found;
end $$;
revoke all on function public.friend_respond(uuid, boolean) from public, anon;
grant execute on function public.friend_respond(uuid, boolean) to authenticated;

-- Arkadaşlıktan çıkar ya da gönderilen isteği geri al
create function public.friend_remove(p_other uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  delete from public.friendships
   where (user_id = me and friend_id = p_other) or (user_id = p_other and friend_id = me);
  return found;
end $$;
revoke all on function public.friend_remove(uuid) from public, anon;
grant execute on function public.friend_remove(uuid) to authenticated;

-- Liderlik tablosu -------------------------------------------------------------------------
-- p_period 'all': güncel puan (en az 5 dereceli oyun, misafir yok)
-- p_period 'week': son 7 günde biten dereceli oyunlardaki toplam puan kazancı
-- İlk p_limit sıra + (listede değilse) çağıranın kendi sırası döner.
create function public.leaderboard(p_category text, p_period text default 'all', p_limit integer default 50)
returns table (rank bigint, user_id uuid, username text, rating real, games integer, gain real)
language sql stable security definer set search_path = '' as $$
  with base as (
    select r.user_id, p.username, r.rating, r.games,
           coalesce((select sum(case when g.white_id = r.user_id then g.white_delta else g.black_delta end)
                       from public.games g
                      where g.status = 'finished' and g.rated and g.category = r.category
                        and g.ended_at > now() - interval '7 days'
                        and (g.white_id = r.user_id or g.black_id = r.user_id)), 0)::real as gain,
           (select count(*) from public.games g
             where g.status = 'finished' and g.rated and g.category = r.category
               and g.ended_at > now() - interval '7 days'
               and (g.white_id = r.user_id or g.black_id = r.user_id))::integer as week_games
      from public.ratings r
      join public.profiles p on p.id = r.user_id
     where r.category = p_category and not p.is_guest
  ),
  ranked as (
    select row_number() over (
             order by case when p_period = 'week' then b.gain else b.rating end desc, b.rating desc, b.username
           ) as rank,
           b.user_id, b.username, b.rating,
           case when p_period = 'week' then b.week_games else b.games end as games,
           b.gain
      from base b
     where (p_period = 'week' and b.week_games > 0) or (p_period <> 'week' and b.games >= 5)
  )
  select * from ranked
   where rank <= least(greatest(p_limit, 1), 100) or user_id = (select auth.uid())
   order by rank
$$;
revoke all on function public.leaderboard(text, text, integer) from public;
grant execute on function public.leaderboard(text, text, integer) to anon, authenticated;
