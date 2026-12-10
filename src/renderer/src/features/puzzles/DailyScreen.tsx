import { useCallback, useEffect, useState } from 'react'
import type { DailyPuzzle } from '@shared/puzzles'
import { LOCALE, useLang, useT } from '@/i18n'
import { api } from '@/lib/api'
import { WEB_LOCKED } from '@/lib/platform'
import { TasterCta } from '@/features/web/taster'
import { toast } from '@/store/toast'
import { NoPuzzleData, PanelHead, PuzzleExplanation, PuzzleLayout, SolverStatus } from './PuzzleLayout'
import { usePuzzleMeta } from './puzzleStore'
import { useSolver, type SolverResult } from './useSolver'

/** Günün bulmacası: gün boyu aynı; pazartesi en kolay, pazar en zor. Puanı etkilemez. */
export function DailyScreen(): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const [daily, setDaily] = useState<DailyPuzzle | null>(null)
  const [missing, setMissing] = useState(false)
  const streak = usePuzzleMeta((s) => s.stats?.dailyStreak ?? 0)
  const refreshMeta = usePuzzleMeta((s) => s.refresh)

  useEffect(() => {
    void api()
      .puzzles.daily()
      .then((d) => (d ? setDaily(d) : setMissing(true)))
    void refreshMeta()
  }, [refreshMeta])

  // daha önce bitirilmiş günlük bulmaca tahtada yeniden oynatılabilir ama kayıt yapılmaz
  const alreadyDone = daily !== null && daily.status !== 'pending'
  const onResult = useCallback(
    (r: SolverResult): void => {
      if (!daily || alreadyDone) return
      void api()
        .puzzles.attempt({ puzzleId: daily.puzzle.id, mode: 'daily', success: r.success, timeMs: r.timeMs, hints: r.hints })
        .then(() => refreshMeta())
        .catch((e: unknown) => toast(String(e), 'error'))
    },
    [daily, alreadyDone, refreshMeta]
  )
  const solver = useSolver(daily?.puzzle ?? null, { onWrong: 'retry', onResult })

  if (missing) return <NoPuzzleData />

  const locale = LOCALE[lang]
  const day = new Date().toLocaleDateString(locale, { weekday: 'long' })
  const done = solver.phase === 'done'
  const success = done ? !solver.failed : daily?.status === 'solved'

  return (
    <PuzzleLayout solver={solver} testId="puzzle-daily">
      <PanelHead
        title={t('puz.mode.daily')}
        right={streak > 0 ? <span className="badge rated">{t('puz.streak', { n: streak })}</span> : undefined}
      />
      <div className="panel-body">
        {daily && (
          <p className="muted" data-testid="daily-info">
            {new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })} ·{' '}
            {t('puz.daily.difficulty', { day, target: daily.target })}
          </p>
        )}
        {alreadyDone && !done && (
          <div className={`status-box ${daily!.status === 'solved' ? 'ok' : 'bad'}`} data-testid="daily-done">
            {t(daily!.status === 'solved' ? 'puz.daily.solved' : 'puz.daily.failed')}
          </div>
        )}
        <SolverStatus solver={solver} rated={false} />
        {done && daily && (
          <>
            <div className={`status-box ${success ? 'ok' : 'bad'}`}>
              {t(success ? 'puz.daily.solved' : 'puz.daily.failed')}
            </div>
            <PuzzleExplanation puzzle={daily.puzzle} />
          </>
        )}
        {WEB_LOCKED && <TasterCta compact />}
      </div>
    </PuzzleLayout>
  )
}
