-- PawnUp çevrimiçi: ilk şema (hesaplar, puanlar, oyunlar, eşleşme kuyruğu)
-- Yazma işlemleri yalnızca Edge Function'lardan (service_role) yapılır;
-- istemciler (publishable anahtar + oturum) yalnızca okur. Bu yüzden
-- games / ratings / match_queue için insert/update politikası yoktur.

-- Profiller -----------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at  timestamptz not null default now()
);
create unique index profiles_username_lower on public.profiles (lower(username));

alter table public.profiles enable row level security;
create policy "profiller herkese açık" on public.profiles
  for select using (true);
create policy "kendi profilini güncelle" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Kayıtta kullanıcı adını metadata'dan alıp profil açar.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  insert into public.ratings (user_id, category)
  values (new.id, 'blitz'), (new.id, 'rapid'), (new.id, 'classical');
  return new;
end $$;

-- Puanlar (Glicko-2, süre türüne göre) ----------------------------------------
create table public.ratings (
  user_id   uuid not null references public.profiles (id) on delete cascade,
  category  text not null check (category in ('blitz', 'rapid', 'classical')),
  rating    real not null default 1500,
  rd        real not null default 350,
  vol       real not null default 0.06,
  games     integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);
alter table public.ratings enable row level security;
create policy "puanlar herkese açık" on public.ratings for select using (true);

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Oyunlar ---------------------------------------------------------------------
create table public.games (
  id            uuid primary key default gen_random_uuid(),
  white_id      uuid references public.profiles (id) on delete set null,
  black_id      uuid references public.profiles (id) on delete set null,
  category      text not null check (category in ('blitz', 'rapid', 'classical')),
  rated         boolean not null default true,
  initial_ms    integer not null check (initial_ms > 0),
  increment_ms  integer not null default 0 check (increment_ms >= 0),
  invite_code   text unique,                       -- arkadaşa davet (bekleyen oyun)
  status        text not null default 'waiting'
                check (status in ('waiting', 'active', 'finished', 'aborted')),
  fen           text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  moves         text[] not null default '{}',      -- UCI hamleleri
  white_ms      integer not null,                  -- son hamle anındaki kalan süre
  black_ms      integer not null,
  last_move_at  timestamptz,                       -- saat bu andan itibaren işler
  draw_offer    text check (draw_offer in ('w', 'b')),
  result        text check (result in ('1-0', '0-1', '1/2-1/2')),
  termination   text,                              -- mate, timeout, resign, draw, stalemate, abandon…
  white_rating  real,                              -- oyun başındaki puanlar
  black_rating  real,
  white_delta   real,
  black_delta   real,
  created_at    timestamptz not null default now(),
  ended_at      timestamptz
);
create index games_active on public.games (status, created_at desc) where status = 'active';
create index games_white on public.games (white_id, created_at desc);
create index games_black on public.games (black_id, created_at desc);

alter table public.games enable row level security;
-- Bekleyen davetler gizli (kod bilinmeden görünmesin); diğer oyunlar izlenebilir.
create policy "oyunlar izlenebilir" on public.games
  for select using (status <> 'waiting'
                    or white_id = (select auth.uid())
                    or black_id = (select auth.uid()));

-- Hamleler ve izleyiciler için canlı yayın
alter publication supabase_realtime add table public.games;

-- Eşleşme kuyruğu ---------------------------------------------------------------
create table public.match_queue (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  category     text not null check (category in ('blitz', 'rapid', 'classical')),
  initial_ms   integer not null,
  increment_ms integer not null,
  rating       real not null,
  created_at   timestamptz not null default now()
);
alter table public.match_queue enable row level security;
create policy "kendi kuyruk kaydını gör" on public.match_queue
  for select to authenticated using (user_id = (select auth.uid()));

-- Kayıttan önce kullanıcı adı boş mu? (giriş yapmamış kullanıcı da sorabilir)
create function public.username_available(name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select name ~ '^[A-Za-z0-9_]{3,20}$'
     and not exists (select 1 from public.profiles p where lower(p.username) = lower(name))
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Tetikleyici fonksiyonu yalnızca auth şeması çağırır; API'den çağrılamasın.
revoke all on function public.handle_new_user() from public, anon, authenticated;
