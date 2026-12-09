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

export function webAllows(pathname: string): boolean {
  return WEB_OPEN.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

/**
 * Kilitli web sürümünde yerel profil sistemi yok (Emir, 2026-12-09): tarayıcı tek bir gizli profille açılır,
 * giriş ekranı ve Profil sayfası gösterilmez. Çevrimiçi için PawnUp hesabıyla giriş aynen var.
 */
export const HAS_PROFILES = !WEB_LOCKED

/** Bu bölüm o anki sürümde kilitli mi */
export const isLocked = (pathname: string): boolean => WEB_LOCKED && pathname !== '/' && !webAllows(pathname)
