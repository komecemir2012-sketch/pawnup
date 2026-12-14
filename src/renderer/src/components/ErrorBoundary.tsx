import { Component, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useT } from '@/i18n'

/**
 * Bir ekranda beklenmeyen hata olursa bütün uygulama boş sayfaya dönmesin (2026-12-11: canlı oyunda çökme
 * ekranı tamamen kapatıyordu). Adres değişince ya da "devam et"e basınca ekran yeniden kurulur.
 */
export function RouteErrorBoundary({ children }: { children: ReactNode }): React.JSX.Element {
  const { pathname } = useLocation()
  return <Boundary resetKey={pathname}>{children}</Boundary>
}

class Boundary extends Component<{ resetKey: string; children: ReactNode }, { error: Error | null; key: string; tries: number }> {
  state = { error: null as Error | null, key: this.props.resetKey, tries: 0 }

  static getDerivedStateFromError(error: Error): Partial<Boundary['state']> {
    return { error }
  }

  static getDerivedStateFromProps(props: { resetKey: string }, state: Boundary['state']): Partial<Boundary['state']> | null {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }): void {
    console.error('[ekran hatası]', error, info.componentStack)
  }

  render(): ReactNode {
    if (!this.state.error) return <div key={this.state.tries} style={{ display: 'contents' }}>{this.props.children}</div>
    return <Fallback onRetry={() => this.setState((s) => ({ error: null, tries: s.tries + 1 }))} />
  }
}

function Fallback({ onRetry }: { onRetry: () => void }): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  return (
    <div className="page" data-testid="screen-error">
      <section className="card" style={{ maxWidth: 520 }}>
        <h1>{t('crash.title')}</h1>
        <p className="muted">{t('crash.body')}</p>
        <div className="form-actions">
          <button className="btn" onClick={() => nav('/')} data-testid="screen-error-home">
            {t('crash.home')}
          </button>
          <button className="btn primary" onClick={onRetry} data-testid="screen-error-retry">
            {t('crash.retry')}
          </button>
        </div>
      </section>
    </div>
  )
}
