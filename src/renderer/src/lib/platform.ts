/**
 * Hangi ortamda çalışıyoruz. Web girişi (`src/web/main.ts`) arayüzü yüklemeden önce
 * `globalThis.__PAWNUP_WEB__` değerini koyar; masaüstünde tanımsızdır.
 *   'locked' → pawnup.net/play: yalnızca oyun (bota karşı + çevrimiçi), gerisi "uygulamada" ekranı (Emir, 2026-12-09)
 *   'full'   → web derlemesi her şey açık (yalnızca testler: PAWNUP_WEB_FULL=1)
 */
const mode = (globalThis as { __PAWNUP_WEB__?: 'locked' | 'full' }).__PAWNUP_WEB__

export const IS_WEB = mode === 'locked' || mode === 'full'
export const WEB_LOCKED = mode === 'locked'

/** Kilitli web sürümünde açık olan bölümler (kök sayfa Oyna'ya gider) */
const WEB_OPEN = ['/play', '/online', '/settings', '/about']
/**
 * Tadımlık (Emir'in onayıyla, 2026-12-10): günün bulmacası ve oyun incelemesi (günde 1, `features/web/taster.ts`)
 * web'de de açık; arkasından uygulamayı indirme çağrısı gelir. Alt sayfaları (kendini test et vb.) kilitli kalır.
 */
const WEB_TASTER = [/^\/puzzles\/daily$/, /^\/review\/[^/]+$/]

export function webAllows(pathname: string): boolean {
  return WEB_OPEN.some((p) => pathname === p || pathname.startsWith(p + '/')) || WEB_TASTER.some((re) => re.test(pathname))
}

/**
 * Kilitli web sürümünde yerel profil sistemi yok (Emir, 2026-12-09): tarayıcı tek bir gizli profille açılır,
 * giriş ekranı ve Profil sayfası gösterilmez. Çevrimiçi için PawnUp hesabıyla giriş aynen var.
 */
export const HAS_PROFILES = !WEB_LOCKED

/** Bu bölüm o anki sürümde kilitli mi */
export const isLocked = (pathname: string): boolean => WEB_LOCKED && pathname !== '/' && !webAllows(pathname)

/**
 * Telefon / tablet mi (Emir, 2026-12-09: telefonda Microsoft Store "indir" düğmeleri görünmesin;
 * telefon uygulaması gelince buraya mağaza bağlantısı konur). iPadOS masaüstü gibi görünür: dokunmatik Mac = iPad.
 */
export function isPhoneUA(ua: string, touchPoints = 0): boolean {
  return /Android|iPhone|iPad|iPod|Mobile|Windows Phone|Opera Mini|IEMobile/i.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)
}
export const IS_PHONE = typeof navigator !== 'undefined' && isPhoneUA(navigator.userAgent, navigator.maxTouchPoints ?? 0)

/** Windows uygulamasını indirme düğmeleri: yalnızca web'de ve telefon dışında */
export const SHOW_STORE = WEB_LOCKED && !IS_PHONE
