/**
 * Yakınlaştırma yalnızca tahtada kapalı (1.3.3; önce bütün sayfada kapalıydı — erişilebilirlik sorunu).
 * Asıl sorun (Emir, 2026-12-11) iOS Safari'nin 14 px yazı kutusuna odaklanınca sayfayı büyütüp bırakmasıydı;
 * bu, telefonda yazı kutularının 16 px olmasıyla çözülür (`styles/pro.css`, `pointer: coarse`). Sayfa artık iki
 * parmakla büyütülebilir; tahtanın üstünde ise kıstırma/çift dokunma taş oynatmayı bozmasın diye engellenir
 * (`.cg-wrap { touch-action: none }` + Safari için `gesture*` olayları).
 */
const BOARD = '.cg-wrap, .board-root'

/** Olay tahtanın içinde mi başladı */
export function onBoard(target: EventTarget | null): boolean {
  return !!(target as Element | null)?.closest?.(BOARD)
}

export function preventZoom(doc: Document = document): void {
  const stopOnBoard = (e: Event): void => {
    if (onBoard(e.target)) e.preventDefault()
  }
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) doc.addEventListener(type, stopOnBoard, { passive: false })
  doc.addEventListener(
    'touchmove',
    (e) => {
      if ((e as TouchEvent).touches.length > 1 && onBoard(e.target)) e.preventDefault()
    },
    { passive: false }
  )
}
