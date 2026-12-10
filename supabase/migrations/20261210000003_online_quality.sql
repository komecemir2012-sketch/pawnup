-- PawnUp çevrimiçi oyun kalitesi (Emir, 2026-12-10)
--  * Hazır sohbet: games.chat (yalnızca mesaj kimlikleri; yazan live-game fonksiyonudur, istemci yazamaz)
--  * Oyuncu bildirimi: reports (oyuncu yalnızca kendi oyunundaki rakibini, oyun başına bir kez bildirir; okuyan yalnızca yönetici)
--  * Geri bildirim formu: feedback (hesapsız da gönderilebilir; okuyan yalnızca yönetici; saatlik sınır)
--  * Bulut yedeği: cloud_backups (hesap başına tek yedek; yalnızca sahibi okur/yazar; misafir hesaplar kullanamaz)

-- Hazır sohbet ---------------------------------------------------------------------
alter table public.games add column if not exists chat jsonb not null default '[]'::jsonb;

-- Oyuncu bildirimi --------------------------------------------------------------------
create table public.reports (
  id          bigint generated always as identity primary key,
  reporter_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reported_id uuid references auth.users (id) on delete set null,
  game_id     uuid references public.games (id) on delete set null,
  reason      text not null check (reason in ('cheat', 'abuse', 'stalling', 'other')),
  note        text check (note is null or char_length(note) <= 500),
  status      text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at  timestamptz not null default now(),
  unique (reporter_id, game_id)
);
create index reports_open on public.reports (status, created_at desc);
create index reports_reported on public.reports (reported_id);
alter table public.reports enable row level security;
-- Okuma politikası yok: bildirimleri yalnızca panelden (service_role) görülür.
create policy "rakibini bildir" on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and reported_id is not null
    and reported_id <> reporter_id
    and exists (
      select 1 from public.games g
       where g.id = game_id
         and ((g.white_id = reporter_id and g.black_id = reported_id)
           or (g.black_id = reporter_id and g.white_id = reported_id))
    )
  );
revoke all on public.reports from anon, authenticated;
grant insert (reported_id, game_id, reason, note) on public.reports to authenticated;

-- Geri bildirim --------------------------------------------------------------------
create table public.feedback (
  id          bigint generated always as identity primary key,
  user_id     uuid default auth.uid() references auth.users (id) on delete set null,
  kind        text not null check (kind in ('bug', 'idea', 'other')),
  message     text not null check (char_length(btrim(message)) between 10 and 2000),
  contact     text check (contact is null or char_length(contact) <= 254),
  app_version text check (app_version is null or char_length(app_version) <= 40),
  platform    text check (platform is null or platform in ('desktop', 'store', 'web')),
  lang        text check (lang is null or char_length(lang) <= 5),
  created_at  timestamptz not null default now()
);
create index feedback_recent on public.feedback (created_at desc);
alter table public.feedback enable row level security;
create policy "geri bildirim gönder" on public.feedback for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
revoke all on public.feedback from anon, authenticated;
grant insert (kind, message, contact, app_version, platform, lang) on public.feedback to anon, authenticated;

-- Saatlik sınır: hesap başına 5, hesapsız gönderimler toplamda 60 (spam'e karşı basit fren)
create function public.feedback_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  select count(*) into n from public.feedback f
   where f.created_at > now() - interval '1 hour'
     and f.user_id is not distinct from new.user_id;
  if n >= (case when new.user_id is null then 60 else 5 end) then
    raise exception 'rate_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.feedback_rate_limit() from public, anon, authenticated;
create trigger feedback_rate_limit before insert on public.feedback
  for each row execute function public.feedback_rate_limit();

-- Bulut yedeği ---------------------------------------------------------------------
-- data: uygulamanın yedek dosyası (JSON), gzip + base64. Son yazan kazanır (tek yedek).
create table public.cloud_backups (
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data           text not null check (char_length(data) <= 12000000),
  bytes          integer not null check (bytes >= 0),
  schema_version integer not null,
  app_version    text check (app_version is null or char_length(app_version) <= 40),
  platform       text check (platform is null or platform in ('desktop', 'store', 'web')),
  counts         jsonb,
  updated_at     timestamptz not null default now()
);
alter table public.cloud_backups enable row level security;
create policy "kendi yedeğim" on public.cloud_backups for all to authenticated
  using (user_id = (select auth.uid()) and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false))
  with check (user_id = (select auth.uid()) and not coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false));
revoke all on public.cloud_backups from anon, authenticated;
grant select, delete on public.cloud_backups to authenticated;
grant insert (user_id, data, bytes, schema_version, app_version, platform, counts),
      update (user_id, data, bytes, schema_version, app_version, platform, counts) on public.cloud_backups to authenticated;

create function public.cloud_backups_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger cloud_backups_touch before insert or update on public.cloud_backups
  for each row execute function public.cloud_backups_touch();
