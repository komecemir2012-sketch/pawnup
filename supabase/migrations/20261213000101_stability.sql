-- PawnUp 1.3.3 misafir saklama (2026-12-13)
-- Sürüm sayacı (`games.revision`), tek işlemde sonuç + puan (`live_finish`) ve her dakika çalışan temizlik (`live_expire`)
-- önceki migration'da (20261213000001_live_stability.sql, üretimde 2026-12-14'te uygulandı). Burada yalnızca:
-- 7 gündür girmeyen misafir (anonim) hesaplar ve geride kalan misafir oyunları her gece silinir.
-- Tekrar çalıştırılabilir (idempotent).

create extension if not exists pg_cron with schema pg_catalog;

-- Misafir saklama: misafir ilerlemesi tutulmaz; oyun kayıtları yalnızca kısa süre (adil oyun / bildirimler için).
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
select cron.schedule('pawnup-cleanup-guests', '30 3 * * *', 'select public.cleanup_guests()');
