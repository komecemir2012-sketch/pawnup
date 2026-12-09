import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AppInfo } from '@shared/api'
import { APP_META } from '@shared/appMeta'
import thirdParty from '@shared/data/thirdParty.json'
import { Icon } from '@/components/Icon'
import { LogoMark } from '@/components/Logo'
import { useT } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'

interface Pkg {
  name: string
  version: string
  license: string
  url: string
  text: string
}
interface Asset {
  id: string
  name: string
  use: string
  license: string
  author: string
  url: string
}

/** "Lisanslar / Hakkında": sürüm, GPL bildirimi, kaynak kodu adresi, tüm üçüncü taraf lisansları. */
export function AboutScreen(): React.JSX.Element {
  const t = useT()
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => {
    void api().app.info().then(setInfo)
  }, [])

  const packages = thirdParty.packages as Pkg[]
  const assets = thirdParty.assets as Asset[]
  const gpl = packages.find((p) => p.name === 'chessground')?.text ?? ''
  const edition = !info ? '' : info.store ? t('about.edition.store') : info.isPackaged ? t('about.edition.desktop') : t('about.edition.dev')

  const copy = async (text: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text)
      toast(t('about.copied'), 'success')
    } catch {
      /* pano erişimi yoksa metin yine seçilebilir */
    }
  }

  return (
    <div className="page about-page" data-testid="about-screen">
      <header className="page-head">
        <div className="about-brand">
          <LogoMark size={56} />
          <div>
            <h1>{t('about.title')}</h1>
            <p className="muted">
              {APP_META.name} · {t('about.tagline')}
            </p>
            <p className="muted small" data-testid="about-version">
              {t('about.version', { version: info?.version ?? '…' })} · {edition}
            </p>
          </div>
        </div>
        <Link className="btn" to="/settings" data-testid="about-back">
          <Icon name="prev" size={18} /> {t('about.back')}
        </Link>
      </header>

      <section className="card">
        <h2>{t('about.licenseTitle')}</h2>
        <p>{t('about.licenseBody')}</p>
        <h3>{t('about.sourceTitle')}</h3>
        <p className="muted">{t('about.sourceBody')}</p>
        <div className="about-url">
          <code className="mono" data-testid="about-source-url">
            {APP_META.SOURCE_URL}
          </code>
          <button className="btn small" onClick={() => void copy(APP_META.SOURCE_URL)}>
            {t('about.copy')}
          </button>
        </div>
        <button className="btn small ghost" onClick={() => setOpen(open === '__gpl' ? null : '__gpl')} aria-expanded={open === '__gpl'}>
          {open === '__gpl' ? t('about.hideText') : t('about.fullLicense')}
        </button>
        {open === '__gpl' && <pre className="license-text">{gpl}</pre>}
      </section>

      <section className="card">
        <h2>{t('about.privacyTitle')}</h2>
        <p>{t('about.privacyBody')}</p>
      </section>

      <section className="card">
        <h2>{t('about.assetsTitle')}</h2>
        <ul className="license-list" data-testid="about-assets">
          {assets.map((a) => (
            <li key={a.id}>
              <div className="license-row">
                <strong>{a.name}</strong>
                <span className="badge">{a.license}</span>
              </div>
              <div className="muted small">
                {a.use}
                {a.author !== '—' && <> · {a.author}</>}
              </div>
              {a.url && <div className="muted small mono">{a.url}</div>}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>{t('about.packagesTitle', { n: packages.length })}</h2>
        <ul className="license-list" data-testid="about-packages">
          {packages.map((p) => {
            const id = `${p.name}@${p.version}`
            return (
              <li key={id}>
                <div className="license-row">
                  <strong>
                    {p.name} <span className="muted small">{p.version}</span>
                  </strong>
                  <span className="badge">{p.license}</span>
                  <button className="btn small ghost" onClick={() => setOpen(open === id ? null : id)} aria-expanded={open === id}>
                    {open === id ? t('about.hideText') : t('about.showText')}
                  </button>
                </div>
                {p.url && <div className="muted small mono">{p.url}</div>}
                {open === id && <pre className="license-text">{p.text}</pre>}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
