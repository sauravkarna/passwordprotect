import { useState, type FormEvent } from 'react'
import {
  getExportCapabilities,
  type ExportDestination,
} from '../backup/exportBackup'
import { BACKUP_EXTENSION } from '../backup/backupFormat'

type BackupPanelProps = {
  mode: 'setup' | 'locked' | 'unlocked'
  busy: boolean
  hasVault: boolean
  onExport: (destination: ExportDestination) => Promise<void>
  onImport: (file: File, masterPassword: string) => Promise<void>
}

export function BackupPanel({
  mode,
  busy,
  hasVault,
  onExport,
  onImport,
}: BackupPanelProps) {
  const caps = getExportCapabilities()
  const [importPassword, setImportPassword] = useState('')
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [importBusy, setImportBusy] = useState(false)

  async function handleExport(destination: ExportDestination) {
    setLocalError(null)
    setStatusMessage(null)
    try {
      await onExport(destination)
      if (destination === 'save') {
        setStatusMessage(
          'Encrypted backup saved. Choose a USB drive, OneDrive/Google Drive folder, or any local path in the dialog.',
        )
      } else if (destination === 'share') {
        setStatusMessage('Encrypted backup shared.')
      } else {
        setStatusMessage(
          'Encrypted backup downloaded. Move it to USB, Drive, OneDrive, or another device.',
        )
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setLocalError(
        err instanceof Error ? err.message : 'Could not export backup.',
      )
    }
  }

  function handleFileChosen(fileList: FileList | null) {
    const file = fileList?.[0] ?? null
    setPendingFile(file)
    setLocalError(null)
    setStatusMessage(null)
  }

  async function handleImport(event: FormEvent) {
    event.preventDefault()
    setLocalError(null)
    setStatusMessage(null)
    if (!pendingFile) {
      setLocalError('Choose a backup file to import.')
      return
    }
    if (!importPassword) {
      setLocalError('Enter the master password for this backup.')
      return
    }

    if (
      hasVault &&
      !window.confirm(
        'Importing will replace the vault on this device with the encrypted backup. Continue?',
      )
    ) {
      return
    }

    setImportBusy(true)
    try {
      await onImport(pendingFile, importPassword)
      setImportPassword('')
      setPendingFile(null)
      setStatusMessage('Vault imported. Entries stay encrypted until you use them.')
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Could not import backup.',
      )
    } finally {
      setImportBusy(false)
    }
  }

  const working = busy || importBusy

  return (
    <section className={`panel backup-panel${mode === 'unlocked' ? '' : ' unlock-backup'}`}>
      <h2>Backup</h2>
      <p className="muted small form-hint">
        Export copies encrypted vault data only — secrets are never decrypted for
        backup. Save to USB, a synced Drive/OneDrive folder, or download and move
        the file yourself. Import on another device with the same master password.
      </p>

      {hasVault && (
        <div className="backup-actions">
          {caps.savePicker && (
            <button
              type="button"
              className="btn secondary"
              disabled={working}
              onClick={() => handleExport('save')}
            >
              Save to folder / USB…
            </button>
          )}
          <button
            type="button"
            className="btn secondary"
            disabled={working}
            onClick={() => handleExport('download')}
          >
            Download backup
          </button>
          {caps.share && (
            <button
              type="button"
              className="btn secondary"
              disabled={working}
              onClick={() => handleExport('share')}
            >
              Share…
            </button>
          )}
        </div>
      )}

      <form className="stack import-form" onSubmit={handleImport}>
        <label className="field">
          <span>Import encrypted backup ({BACKUP_EXTENSION})</span>
          <input
            type="file"
            accept={`.json,${BACKUP_EXTENSION},application/json`}
            disabled={working}
            onChange={(e) => handleFileChosen(e.target.files)}
          />
          <span className="file-label">
            {pendingFile ? pendingFile.name : 'No file chosen'}
          </span>
        </label>
        <label className="field">
          <span>Master password for backup</span>
          <input
            type="password"
            autoComplete="current-password"
            value={importPassword}
            onChange={(e) => setImportPassword(e.target.value)}
            required
            disabled={working || !pendingFile}
          />
        </label>
        <button
          type="submit"
          className="btn primary"
          disabled={working || !pendingFile}
        >
          {importBusy ? 'Importing…' : 'Import vault'}
        </button>
      </form>

      {localError && (
        <p className="error" role="alert">
          {localError}
        </p>
      )}
      {statusMessage && (
        <p className="status-message" role="status">
          {statusMessage}
        </p>
      )}
    </section>
  )
}
