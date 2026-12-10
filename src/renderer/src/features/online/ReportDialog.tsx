import { useState } from 'react'
import type { LiveGame } from '@shared/cloud'
import { REPORT_NOTE_MAX, REPORT_REASONS, type ReportReason } from '@shared/community'
import { Modal } from '@/components/Modal'
import { useT, type TKey } from '@/i18n'
import { api } from '@/lib/api'
import { toast } from '@/store/toast'

/** Rakibi bildir: neden + isteğe bağlı not. Bildirim yalnızca PawnUp ekibine gider (Supabase `reports`). */
export function ReportDialog({
  game,
  reported,
  name,
  onClose,
  onSent
}: {
  game: LiveGame
  reported: string
  name: string
  onClose: () => void
  onSent: () => void
}): React.JSX.Element {
  const t = useT()
  const [reason, setReason] = useState<ReportReason>('cheat')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async (): Promise<void> => {
    setBusy(true)
    const r = await api().cloud.live.report(game.id, reported, reason, note)
    setBusy(false)
    if (r.ok || r.error === 'alreadyReported') {
      toast(r.ok ? t('report.sent') : t('online.err.alreadyReported'), 'success')
      onSent()
    } else toast(t(`online.err.${r.error}` as TKey), 'error')
  }

  return (
    <Modal title={t('report.title', { name })} onClose={onClose}>
      <div data-testid="report-dialog">
        <p className="muted small">{t('report.intro')}</p>
        <div className="report-reasons">
          {REPORT_REASONS.map((r) => (
            <label key={r} className="radio-row">
              <input type="radio" name="report-reason" checked={reason === r} onChange={() => setReason(r)} data-testid={`report-reason-${r}`} />
              <span>{t(`report.reason.${r}` as TKey)}</span>
            </label>
          ))}
        </div>
        <label className="field">
          <span>{t('report.note')}</span>
          <textarea
            rows={3}
            className="form-textarea"
            maxLength={REPORT_NOTE_MAX}
            value={note}
            placeholder={t('report.notePlaceholder')}
            onChange={(e) => setNote(e.target.value)}
            data-testid="report-note"
          />
        </label>
        <div className="row gap end">
          <button className="btn ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn danger" disabled={busy} onClick={() => void send()} data-testid="report-send">
            {t('report.send')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
