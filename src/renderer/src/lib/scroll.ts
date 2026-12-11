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
