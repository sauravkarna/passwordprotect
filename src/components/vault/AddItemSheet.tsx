import { useEffect } from 'react'
import { CloseIcon } from './Icons'
import { SecretForm } from '../SecretForm'
import type { SecretKind, SecretPayloadMap } from '../../types/secrets'

type AddItemSheetProps = {
  open: boolean
  busy: boolean
  onClose: () => void
  onSave: <K extends SecretKind>(
    kind: K,
    payload: SecretPayloadMap[K],
  ) => Promise<void>
}

export function AddItemSheet({ open, busy, onClose, onSave }: AddItemSheetProps) {
  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.body.classList.add('sheet-open')
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.classList.remove('sheet-open')
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="sheet-overlay" role="presentation" onClick={onClose}>
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-item-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="sheet-header">
          <button type="button" className="text-link" onClick={onClose}>
            Cancel
          </button>
          <h2 id="add-item-title">Add New Item</h2>
          <button type="button" className="icon-btn sheet-close" onClick={onClose} aria-label="Close">
            <CloseIcon className="icon-btn-svg" />
          </button>
        </header>
        <SecretForm
          variant="sheet"
          busy={busy}
          onSave={onSave}
          onSaved={onClose}
        />
      </div>
    </div>
  )
}
