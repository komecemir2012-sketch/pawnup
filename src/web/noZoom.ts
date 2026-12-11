/**
 * Telefonda sayfa hiç büyümesin (Emir, 2026-12-11): iOS Safari yazı kutusuna odaklanınca ya da
 * iki parmakla kıstırınca sayfayı büyütüp öyle bırakıyordu; tahta ve başlık ekrandan taşıyordu.
 * - Safari `user-scalable=no`'yu yok sayar; kıstırma `gesture*` olaylarıyla engellenir.
 * - Çok parmaklı dokunmada tarayıcının yakınlaştırması `touchmove` ile durdurulur.
 * - Yine de büyümüş kalırsa (eski sürümden kalan), viewport etiketi yeniden yazılarak ölçek 1'e döner.
 */
export function preventZoom(doc: Document = document, win: Window = window): void {
  const stop = (e: Event): void => e.preventDefault()
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) doc.addEventListener(type, stop, { passive: false })
  doc.addEventListener(
    'touchmove',
    (e) => {
      if ((e as TouchEvent).touches.length > 1) e.preventDefault()
    },
    { passive: false }
  )

  const meta = doc.querySelector<HTMLMetaElement>('meta[name=viewport]')
  const vv = win.visualViewport
  if (!meta || !vv) return
  const content = meta.content
  const reset = (): void => {
    if (vv.scale <= 1.01) return
    // iOS içeriği değişen viewport etiketini yeniden uygular → ölçek maximum-scale'e (1) iner
    meta.content = `${content}, minimum-scale=1`
    requestAnimationFrame(() => {
      meta.content = content
    })
  }
  reset()
  vv.addEventListener('resize', () => {
    // klavye kapanınca / odak gidince büyük kaldıysa geri al (yazarken dokunma)
    const el = doc.activeElement
    if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) reset()
  })
  doc.addEventListener('focusout', () => setTimeout(reset, 50))
}
