import { useState, type FormEvent } from 'react'
import type { ExportDestination } from '../backup/exportBackup'
import { BackupPanel } from './BackupPanel'

type UnlockScreenProps = {
  mode: 'needs-setup' | 'locked'
  busy: boolean
  error: string | null
  hasVault: boolean
  onSetup: (password: string) => Promise<void>
  onUnlock: (password: string) => Promise<void>
  onExport: (destination: ExportDestination) => Promise<void>
  onImport: (file: File, masterPassword: string) => Promise<void>
}

export function UnlockScreen({
  mode,
  busy,
  error,
  hasVault,
  onSetup,
  onUnlock,
  onExport,
  onImport,
}: UnlockScreenProps) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  const isSetup = mode === 'needs-setup'

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setLocalError(null)

    if (isSetup) {
      if (password !== confirm) {
        setLocalError('Passwords do not match.')
        return
      }
      try {
        await onSetup(password)
        setPassword('')
        setConfirm('')
      } catch {
        // surfaced via hook error — password kept so the user can retry
      }
      return
    }

    try {
      await onUnlock(password)
      setPassword('')
    } catch {
      // surfaced via hook error — password kept so the user can retry
    }
  }

  return (
    <main className="screen unlock-screen unlock-with-backup">
      <div className="unlock-card">
        <p className="brand">PasswordProtect</p>
        <h1>{isSetup ? 'Create master password' : 'Unlock vault'}</h1>
        <p className="muted">
          {isSetup
            ? 'This password encrypts all saved credentials on this device. There is no recovery if you forget it.'
            : 'Enter your master password to decrypt your local vault.'}
        </p>

        <form className="stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>Master password</span>
            <input
              type="password"
              autoComplete={isSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={isSetup ? 8 : 1}
              required
              disabled={busy}
              autoFocus
            />
          </label>

          {isSetup && (
            <label className="field">
              <span>Confirm password</span>
              <input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                minLength={8}
                required
                disabled={busy}
              />
            </label>
          )}

          {(localError || error) && (
            <p className="error" role="alert">
              {localError || error}
            </p>
          )}

          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? 'Working…' : isSetup ? 'Create vault' : 'Unlock'}
          </button>
        </form>
      </div>

      <BackupPanel
        mode={isSetup ? 'setup' : 'locked'}
        busy={busy}
        hasVault={hasVault}
        onExport={onExport}
        onImport={onImport}
      />
    </main>
  )
}
