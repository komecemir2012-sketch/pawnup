import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon, type IconName } from '@/components/Icon'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { useFocus } from './toolStore'

const TOOLS: { id: string; route: string; icon: IconName; title: TKey; desc: TKey; bestKey?: string }[] = [
  { id: 'mate', route: '/tools/mate', icon: 'bolt', title: 'tool.mate', desc: 'tool.mateDesc', bestKey: 'tool:mate-race' },
  { id: 'coords', route: '/tools/coords', icon: 'target', title: 'tool.coords', desc: 'tool.coordsDesc', bestKey: 'tool:coords-white' },
  { id: 'vision', route: '/tools/vision', icon: 'evalbar', title: 'tool.vision', desc: 'tool.visionDesc', bestKey: 'tool:vision-follow' },
  { id: 'knight', route: '/tools/knight', icon: 'knight', title: 'tool.knight', desc: 'tool.knightDesc', bestKey: 'tool:vision-knight' },
  { id: 'attacked', route: '/tools/attacked', icon: 'alert', title: 'tool.attacked', desc: 'tool.attackedDesc', bestKey: 'tool:vision-attacked' },
  { id: 'guess', route: '/tools/guess', icon: 'users', title: 'tool.guess', desc: 'tool.guessDesc' },
  { id: 'glossary', route: '/tools/glossary', icon: 'library', title: 'tool.glossary', desc: 'tool.glossaryDesc' },
  { id: 'editor', route: '/tools/editor', icon: 'tools', title: 'tool.editor', desc: 'tool.editorDesc' }
]

/** Araçlar ana sayfası. */
export function ToolsHub(): React.JSX.Element {
  const t = useT()
  const nav = useNavigate()
  const focus = useFocus()
  const [best, setBest] = useState<Record<string, unknown>>({})

  useEffect(() => {
    void api().store.all('tool:').then(setBest)
  }, [])

  return (
    <div className="page" data-testid="tools-hub">
      <header className="page-head">
        <div>
          <h1>{t('nav.tools')}</h1>
          <p className="muted">{t('tool.subtitle')}</p>
        </div>
      </header>
      <div className="mode-grid">
        {TOOLS.map((tool) => {
          const b = tool.bestKey ? (best[tool.bestKey] as { best?: number } | undefined)?.best : undefined
          return (
            <button key={tool.id} className="card action mode-card" onClick={() => nav(tool.route)} data-testid={`tool-${tool.id}`}>
              <Icon name={tool.icon} size={32} />
              <div className="grow">
                <strong>{t(tool.title)}</strong>
                <span className="muted small">{t(tool.desc)}</span>
              </div>
              {b ? <span className="badge">{t('tool.best', { n: b })}</span> : null}
            </button>
          )
        })}
        <button className="card action mode-card" onClick={() => focus.set(!focus.on)} data-testid="tool-focus" data-on={focus.on ? '1' : '0'}>
          <Icon name="half" size={32} />
          <div className="grow">
            <strong>{t('tool.focus')}</strong>
            <span className="muted small">{t('tool.focusDesc')}</span>
          </div>
          <span className="badge">{focus.on ? t('tool.focusExit') : t('tool.focusOn')}</span>
        </button>
      </div>
    </div>
  )
}
