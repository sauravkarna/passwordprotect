import { useState } from 'react'
import type { VaultEntryRecord } from '../../db/vaultDb'
import {
  payloadToCopyText,
  payloadToRevealText,
  SECRET_KIND_LABELS,
  type FilePayload,
  type SecretPayload,
} from '../../types/secrets'
import { formatBytes, formatDate, formatRelativeTime, getEntryInitials } from '../../utils/format'
import { getKindBadgeClass, getKindShortLabel } from './categories'
import {
  ChevronLeftIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  TrashIcon,
} from './Icons'

type EntryDetailProps = {
  entry: VaultEntryRecord
  payload: SecretPayload | null
  loading: boolean
  copied: boolean
  showBack?: boolean
  onBack?: () => void
  onLoad: () => Promise<void>
  onCopy: (text: string) => Promise<void>
  onCopyPrimary: () => Promise<void>
  onDownload?: () => Promise<void>
  onDelete: () => Promise<void>
  busy: boolean
}

type DetailField = {
  label: string
  value: string
  secret?: boolean
  copyText?: string
}

export function EntryDetail({
  entry,
  payload,
  loading,
  copied,
  showBack,
  onBack,
  onLoad,
  onCopy,
  onCopyPrimary,
  onDownload,
  onDelete,
  busy,
}: EntryDetailProps) {
  const [revealedFields, setRevealedFields] = useState<Record<string, boolean>>({})

  const fields = payload ? buildDetailFields(entry, payload) : []

  function toggleField(label: string) {
    setRevealedFields((prev) => ({ ...prev, [label]: !prev[label] }))
  }

  return (
    <section className="entry-detail">
      <div className="detail-header">
        {showBack && (
          <button type="button" className="icon-btn detail-back" onClick={onBack} aria-label="Back">
            <ChevronLeftIcon className="icon-btn-svg" />
          </button>
        )}
        <div className="detail-identity">
          <span className="entry-avatar large" aria-hidden="true">
            {getEntryInitials(entry.title)}
          </span>
          <div>
            <h2>{entry.title}</h2>
            <span className={`type-badge ${getKindBadgeClass(entry.kind)}`}>
              {getKindShortLabel(entry.kind)}
            </span>
            <p className="detail-subtitle">{entry.subtitle}</p>
          </div>
        </div>
      </div>

      {!payload && !loading && (
        <div className="detail-empty">
          <p className="muted">Select an item to view decrypted details.</p>
          <button type="button" className="btn primary" onClick={onLoad}>
            Decrypt & View
          </button>
        </div>
      )}

      {loading && <p className="muted detail-loading">Decrypting…</p>}

      {payload && (
        <>
          <div className="detail-fields">
            {fields.map((field) => {
              const isSecret = field.secret === true
              const isRevealed = !isSecret || revealedFields[field.label]
              const displayValue = isRevealed
                ? field.value
                : field.value
                  ? '••••••••••••'
                  : '—'

              return (
                <article key={field.label} className="detail-field">
                  <div className="detail-field-head">
                    <span>{field.label}</span>
                    <div className="detail-field-actions">
                      {isSecret && field.value && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={isRevealed ? 'Hide value' : 'Show value'}
                          onClick={() => toggleField(field.label)}
                        >
                          {isRevealed ? (
                            <EyeOffIcon className="icon-btn-svg" />
                          ) : (
                            <EyeIcon className="icon-btn-svg" />
                          )}
                        </button>
                      )}
                      {field.copyText && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Copy ${field.label}`}
                          onClick={() => onCopy(field.copyText ?? field.value)}
                        >
                          <CopyIcon className="icon-btn-svg" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className={`detail-field-value${isSecret ? ' mono' : ''}`}>{displayValue}</p>
                </article>
              )
            })}
          </div>

          <div className="detail-meta">
            <span>Added {formatRelativeTime(entry.createdAt)}</span>
            <span>Created {formatDate(entry.createdAt)}</span>
            {entry.kind === 'file' && entry.fileSize != null && (
              <span>{formatBytes(entry.fileSize)}</span>
            )}
          </div>

          <div className="detail-actions">
            {entry.kind === 'file' ? (
              <button
                type="button"
                className="btn secondary"
                onClick={onDownload}
                disabled={busy}
              >
                Download
              </button>
            ) : (
              <button
                type="button"
                className="btn secondary"
                onClick={onCopyPrimary}
                disabled={busy}
              >
                {copied ? 'Copied' : 'Copy secret'}
              </button>
            )}
            <button
              type="button"
              className="btn danger"
              onClick={onDelete}
              disabled={busy}
            >
              <TrashIcon className="btn-icon" />
              Delete
            </button>
          </div>
        </>
      )}
    </section>
  )
}

export function EntryDetailPlaceholder() {
  return (
    <section className="entry-detail placeholder">
      <div className="detail-empty">
        <p className="empty-title">Select an item</p>
        <p className="muted">
          Choose a vault entry from the list to view and copy its decrypted details here.
        </p>
      </div>
    </section>
  )
}

function buildDetailFields(
  entry: VaultEntryRecord,
  payload: SecretPayload,
): DetailField[] {
  switch (entry.kind) {
    case 'login': {
      const p = payload as import('../../types/secrets').LoginPayload
      return [
        { label: 'Site', value: p.site, copyText: p.site },
        { label: 'Username', value: p.username, copyText: p.username },
        { label: 'Password', value: p.password, secret: true, copyText: p.password },
      ]
    }
    case 'passkey': {
      const p = payload as import('../../types/secrets').PasskeyPayload
      return [
        { label: 'Site / RP ID', value: p.site, copyText: p.site },
        { label: 'Username', value: p.username, copyText: p.username },
        { label: 'Credential ID', value: p.credentialId, secret: true, copyText: p.credentialId },
        { label: 'User handle', value: p.userHandle || '—', copyText: p.userHandle },
        { label: 'Notes', value: p.notes || '—', copyText: p.notes },
      ]
    }
    case 'api_key': {
      const p = payload as import('../../types/secrets').ApiKeyPayload
      return [
        { label: 'Service', value: p.service, copyText: p.service },
        { label: 'Key name', value: p.keyName || '—', copyText: p.keyName },
        { label: 'API key', value: p.apiKey, secret: true, copyText: p.apiKey },
        { label: 'Notes', value: p.notes || '—', copyText: p.notes },
      ]
    }
    case 'ssh_key': {
      const p = payload as import('../../types/secrets').SshKeyPayload
      return [
        { label: 'Label', value: p.label, copyText: p.label },
        { label: 'Public key', value: p.publicKey || '—', copyText: p.publicKey },
        { label: 'Private key', value: p.privateKey, secret: true, copyText: p.privateKey },
        { label: 'Passphrase', value: p.passphrase || '—', secret: true, copyText: p.passphrase },
      ]
    }
    case 'license_key': {
      const p = payload as import('../../types/secrets').LicenseKeyPayload
      return [
        { label: 'Product', value: p.product, copyText: p.product },
        { label: 'License key', value: p.licenseKey, secret: true, copyText: p.licenseKey },
        { label: 'Owner', value: p.owner || '—', copyText: p.owner },
        { label: 'Notes', value: p.notes || '—', copyText: p.notes },
      ]
    }
    case 'wifi': {
      const p = payload as import('../../types/secrets').WifiPayload
      return [
        { label: 'Network (SSID)', value: p.ssid, copyText: p.ssid },
        { label: 'Password', value: p.password, secret: true, copyText: p.password },
        { label: 'Security', value: p.security, copyText: p.security },
        { label: 'Notes', value: p.notes || '—', copyText: p.notes },
      ]
    }
    case 'recovery_codes': {
      const p = payload as import('../../types/secrets').RecoveryCodesPayload
      return [
        { label: 'Service', value: p.service, copyText: p.service },
        { label: 'Codes', value: p.codes, secret: true, copyText: p.codes },
        { label: 'Notes', value: p.notes || '—', copyText: p.notes },
      ]
    }
    case 'identity': {
      const p = payload as import('../../types/secrets').IdentityPayload
      return [
        { label: 'Document type', value: p.documentType, copyText: p.documentType },
        { label: 'Full name', value: p.fullName, copyText: p.fullName },
        { label: 'Document number', value: p.documentNumber, secret: true, copyText: p.documentNumber },
        { label: 'Details', value: p.details || '—', copyText: p.details },
      ]
    }
    case 'secure_note': {
      const p = payload as import('../../types/secrets').SecureNotePayload
      return [
        { label: 'Title', value: p.title, copyText: p.title },
        { label: 'Note', value: p.body, secret: true, copyText: p.body },
      ]
    }
    case 'file': {
      const p = payload as FilePayload
      return [
        { label: 'File name', value: p.fileName, copyText: p.fileName },
        { label: 'MIME type', value: p.mimeType || 'application/octet-stream' },
        { label: 'Encrypted payload', value: payloadToRevealText(entry.kind, payload) },
      ]
    }
    default:
      return [
        {
          label: SECRET_KIND_LABELS[entry.kind],
          value: payloadToRevealText(entry.kind, payload),
          secret: true,
          copyText: payloadToCopyText(entry.kind, payload),
        },
      ]
  }
}
