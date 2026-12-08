import { useEffect, type ReactNode } from 'react'
import { Icon } from './Icon'

export function Modal({
  title,
  children,
  onClose,
  className
}: {
  title?: ReactNode
  children: ReactNode
  onClose?: () => void
  className?: string
}): React.JSX.Element {
  useEffect(() => {
    if (!onClose) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal ${className ?? ''}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        {onClose && (
          <button className="icon-btn modal-close" onClick={onClose} aria-label="close">
            <Icon name="close" />
          </button>
        )}
        {title && <h2 className="modal-title">{title}</h2>}
        {children}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  text,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger
}: {
  text: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
  danger?: boolean
}): React.JSX.Element {
  return (
    <Modal onClose={onCancel} className="confirm">
      <p className="confirm-text">{text}</p>
      <div className="row gap end">
        <button className="btn ghost" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button className={`btn ${danger ? 'danger' : 'primary'}`} onClick={onConfirm} data-testid="confirm-yes">
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
