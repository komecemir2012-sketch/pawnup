/**
 * Bir öğeyi yalnızca kendi kaydırma kabının içinde görünür yapar.
 * `scrollIntoView` bütün kaydırılabilir ataları (sayfa, `main`) da kaydırır; telefonda hamle
 * listesi tahtanın altında olduğundan her hamlede sayfa bir satır aşağı kayıyordu.
 */
export function scrollIntoContainer(container: HTMLElement, el: Element): void {
  const c = container.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  if (r.top < c.top) container.scrollTop += r.top - c.top
  else if (r.bottom > c.bottom) container.scrollTop += r.bottom - c.bottom
}

/**
 * Sayfayı (ve kaydırılabilir `main`'i) en üste alır. 1.3.3: telefonda bot oyunu başlatınca "Başla" düğmesi sayfanın
 * altında olduğundan sayfa aşağıda kalıyor, tahtanın üstü ekran dışında açılıyordu. Oyun başlarken çağrılır.
 */
export function scrollToTop(doc: Document = document): void {
  doc.defaultView?.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  doc.scrollingElement?.scrollTo?.({ top: 0, left: 0 })
  doc.querySelectorAll<HTMLElement>('.main, .play-screen').forEach((el) => {
    el.scrollTop = 0
  })
}
