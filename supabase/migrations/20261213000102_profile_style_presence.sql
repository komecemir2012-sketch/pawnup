-- PawnUp 1.4.0: profil görünümü (hazır seçenekler) ve arkadaşlar için "son görülme" (2026-12-13)
-- Tekrar çalıştırılabilir (idempotent).

-- Profil görünümü ---------------------------------------------------------------------------
-- Serbest metin yok: yalnızca listeden renk ve unvan. Uygulamadaki liste: supabase/functions/_shared/profileStyle.ts
alter table public.profiles add column if not exists avatar_color text;
alter table public.profiles add column if not exists flair text;

alter table public.profiles drop constraint if exists profiles_avatar_color_check;
alter table public.profiles add constraint profiles_avatar_color_check
  check (avatar_color is null or avatar_color in ('purple', 'indigo', 'blue', 'teal', 'green', 'lime', 'amber', 'orange', 'red', 'pink', 'brown', 'slate'));
alter table public.profiles drop constraint if exists profiles_flair_check;
alter table public.profiles add constraint profiles_flair_check
  check (flair is null or flair in ('learner', 'tactician', 'attacker', 'defender', 'endgame', 'gambiteer', 'speedster', 'thinker', 'puzzler', 'collector'));

-- Mevcut "kendi profilini güncelle" politikası yalnızca kendi satırına izin verir; sütun izinleri:
grant update (avatar_color, flair) on public.profiles to authenticated;

-- Son görülme --------------------------------------------------------------------------------
-- Herkese açık profiles tablosuna konmaz: yalnızca kabul edilmiş arkadaşlar görür (friends_seen).
create table if not exists public.presence_seen (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  seen_at timestamptz not null default now()
);
alter table public.presence_seen enable row level security;
-- Politika yok: okuma/yazma yalnızca aşağıdaki security definer fonksiyonlarla.

-- "Buradayım": uygulama arkadaş listesini / davetleri sorarken en çok dakikada bir çağırır
create or replace function public.touch_seen() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return; end if;
  if exists (select 1 from public.profiles where id = me and is_guest) then return; end if;
  insert into public.presence_seen (user_id, seen_at) values (me, now())
  on conflict (user_id) do update set seen_at = excluded.seen_at
   where public.presence_seen.seen_at < now() - interval '30 seconds';
end $$;
revoke all on function public.touch_seen() from public, anon;
grant execute on function public.touch_seen() to authenticated;

-- Arkadaşlarımın son görülme zamanları
create or replace function public.friends_seen()
returns table (user_id uuid, seen_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.user_id, s.seen_at
    from public.friendships f
    join public.presence_seen s
      on s.user_id = case when f.user_id = (select auth.uid()) then f.friend_id else f.user_id end
   where f.status = 'accepted'
     and (f.user_id = (select auth.uid()) or f.friend_id = (select auth.uid()))
$$;
revoke all on function public.friends_seen() from public, anon;
grant execute on function public.friends_seen() to authenticated;
