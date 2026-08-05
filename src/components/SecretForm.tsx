import { useState, type FormEvent } from 'react'
import { PasswordGenerator } from './PasswordGenerator'
import type { SecretKind, SecretPayloadMap } from '../types/secrets'
import { SECRET_KIND_LABELS, SECRET_KINDS } from '../types/secrets'
import { bytesToBase64 } from '../crypto/vaultCrypto'
import { MAX_FILE_BYTES } from '../hooks/useVault'

type SecretFormProps = {
  busy: boolean
  variant?: 'panel' | 'sheet'
  onSave: <K extends SecretKind>(
    kind: K,
    payload: SecretPayloadMap[K],
  ) => Promise<void>
  onSaved?: () => void
}

function emptyFields() {
  return {
    site: '',
    username: '',
    password: '',
    credentialId: '',
    userHandle: '',
    notes: '',
    service: '',
    keyName: '',
    apiKey: '',
    label: '',
    publicKey: '',
    privateKey: '',
    passphrase: '',
    product: '',
    licenseKey: '',
    owner: '',
    ssid: '',
    security: 'WPA2',
    codes: '',
    documentType: '',
    fullName: '',
    documentNumber: '',
    details: '',
    title: '',
    body: '',
    fileName: '',
    mimeType: '',
    dataBase64: '',
  }
}

export function SecretForm({ busy, variant = 'panel', onSave, onSaved }: SecretFormProps) {
  const [kind, setKind] = useState<SecretKind>('login')
  const [fields, setFields] = useState(emptyFields)
  const [formError, setFormError] = useState<string | null>(null)
  const [fileLabel, setFileLabel] = useState('No file chosen')

  function update<K extends keyof ReturnType<typeof emptyFields>>(
    key: K,
    value: string,
  ) {
    setFields((prev) => ({ ...prev, [key]: value }))
  }

  async function handleFileChange(fileList: FileList | null) {
    const file = fileList?.[0]
    if (!file) {
      setFileLabel('No file chosen')
      update('fileName', '')
      update('mimeType', '')
      update('dataBase64', '')
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      setFormError('File must be 5 MB or smaller.')
      return
    }
    const buffer = await file.arrayBuffer()
    setFileLabel(`${file.name} (${formatBytes(file.size)})`)
    update('fileName', file.name)
    update('mimeType', file.type || 'application/octet-stream')
    update('dataBase64', bytesToBase64(new Uint8Array(buffer)))
    setFormError(null)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    try {
      const payload = buildPayload(kind, fields)
      await onSave(kind, payload)
      setFields(emptyFields())
      setFileLabel('No file chosen')
      onSaved?.()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save.')
    }
  }

  const form = (
    <form className={`stack secret-form${variant === 'sheet' ? ' secret-form-sheet' : ''}`} onSubmit={handleSubmit}>
      {variant === 'sheet' ? (
        <div className="kind-tabs" role="tablist" aria-label="Secret type">
          {SECRET_KINDS.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={kind === value}
              className={`kind-tab${kind === value ? ' active' : ''}`}
              onClick={() => {
                setKind(value)
                setFormError(null)
              }}
              disabled={busy}
            >
              {SECRET_KIND_LABELS[value].split(' / ')[0]}
            </button>
          ))}
        </div>
      ) : (
        <label className="field">
          <span>Type</span>
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as SecretKind)
              setFormError(null)
            }}
            disabled={busy}
          >
            {SECRET_KINDS.map((value) => (
              <option key={value} value={value}>
                {SECRET_KIND_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
      )}

        {kind === 'login' && (
          <>
            <TextField
              label="Site"
              value={fields.site}
              onChange={(v) => update('site', v)}
              placeholder="example.com"
              required
              disabled={busy}
            />
            <TextField
              label="Username"
              value={fields.username}
              onChange={(v) => update('username', v)}
              placeholder="you@email.com"
              required
              disabled={busy}
            />
            <TextField
              label="Password"
              value={fields.password}
              onChange={(v) => update('password', v)}
              required
              disabled={busy}
            />
            <PasswordGenerator onGenerate={(v) => update('password', v)} />
          </>
        )}

        {kind === 'passkey' && (
          <>
            <p className="muted small form-hint">
              Stores passkey reference data locally (credential ID, RP, user).
              Authenticator private keys are not exportable from the device.
            </p>
            <TextField
              label="Site / RP ID"
              value={fields.site}
              onChange={(v) => update('site', v)}
              placeholder="example.com"
              required
              disabled={busy}
            />
            <TextField
              label="Username"
              value={fields.username}
              onChange={(v) => update('username', v)}
              required
              disabled={busy}
            />
            <TextField
              label="Credential ID"
              value={fields.credentialId}
              onChange={(v) => update('credentialId', v)}
              required
              disabled={busy}
            />
            <TextField
              label="User handle"
              value={fields.userHandle}
              onChange={(v) => update('userHandle', v)}
              disabled={busy}
            />
            <AreaField
              label="Notes"
              value={fields.notes}
              onChange={(v) => update('notes', v)}
              disabled={busy}
            />
          </>
        )}

        {kind === 'api_key' && (
          <>
            <TextField
              label="Service"
              value={fields.service}
              onChange={(v) => update('service', v)}
              placeholder="OpenAI, Stripe…"
              required
              disabled={busy}
            />
            <TextField
              label="Key name"
              value={fields.keyName}
              onChange={(v) => update('keyName', v)}
              placeholder="Production"
              disabled={busy}
            />
            <AreaField
              label="API key"
              value={fields.apiKey}
              onChange={(v) => update('apiKey', v)}
              required
              disabled={busy}
              mono
            />
            <AreaField
              label="Notes"
              value={fields.notes}
              onChange={(v) => update('notes', v)}
              disabled={busy}
            />
          </>
        )}

        {kind === 'ssh_key' && (
          <>
            <TextField
              label="Label"
              value={fields.label}
              onChange={(v) => update('label', v)}
              placeholder="GitHub deploy key"
              required
              disabled={busy}
            />
            <AreaField
              label="Public key"
              value={fields.publicKey}
              onChange={(v) => update('publicKey', v)}
              disabled={busy}
              mono
            />
            <AreaField
              label="Private key"
              value={fields.privateKey}
              onChange={(v) => update('privateKey', v)}
              required
              disabled={busy}
              mono
            />
            <TextField
              label="Passphrase"
              value={fields.passphrase}
              onChange={(v) => update('passphrase', v)}
              disabled={busy}
            />
          </>
        )}

        {kind === 'license_key' && (
          <>
            <TextField
              label="Product"
              value={fields.product}
              onChange={(v) => update('product', v)}
              required
              disabled={busy}
            />
            <AreaField
              label="License key"
              value={fields.licenseKey}
              onChange={(v) => update('licenseKey', v)}
              required
              disabled={busy}
              mono
            />
            <TextField
              label="Owner / email"
              value={fields.owner}
              onChange={(v) => update('owner', v)}
              disabled={busy}
            />
            <AreaField
              label="Notes"
              value={fields.notes}
              onChange={(v) => update('notes', v)}
              disabled={busy}
            />
          </>
        )}

        {kind === 'wifi' && (
          <>
            <TextField
              label="Network name (SSID)"
              value={fields.ssid}
              onChange={(v) => update('ssid', v)}
              required
              disabled={busy}
            />
            <TextField
              label="Password"
              value={fields.password}
              onChange={(v) => update('password', v)}
              required
              disabled={busy}
            />
            <label className="field">
              <span>Security</span>
              <select
                value={fields.security}
                onChange={(e) => update('security', e.target.value)}
                disabled={busy}
              >
                <option value="WPA3">WPA3</option>
                <option value="WPA2">WPA2</option>
                <option value="WPA">WPA</option>
                <option value="WEP">WEP</option>
                <option value="Open">Open</option>
              </select>
            </label>
            <AreaField
              label="Notes"
              value={fields.notes}
              onChange={(v) => update('notes', v)}
              disabled={busy}
            />
          </>
        )}

        {kind === 'recovery_codes' && (
          <>
            <TextField
              label="Service"
              value={fields.service}
              onChange={(v) => update('service', v)}
              required
              disabled={busy}
            />
            <AreaField
              label="Codes"
              value={fields.codes}
              onChange={(v) => update('codes', v)}
              placeholder="One code per line"
              required
              disabled={busy}
              mono
            />
            <AreaField
              label="Notes"
              value={fields.notes}
              onChange={(v) => update('notes', v)}
              disabled={busy}
            />
          </>
        )}

        {kind === 'identity' && (
          <>
            <TextField
              label="Document type"
              value={fields.documentType}
              onChange={(v) => update('documentType', v)}
              placeholder="Passport, Driver license…"
              required
              disabled={busy}
            />
            <TextField
              label="Full name"
              value={fields.fullName}
              onChange={(v) => update('fullName', v)}
              required
              disabled={busy}
            />
            <TextField
              label="Document number"
              value={fields.documentNumber}
              onChange={(v) => update('documentNumber', v)}
              required
              disabled={busy}
            />
            <AreaField
              label="Details"
              value={fields.details}
              onChange={(v) => update('details', v)}
              placeholder="Expiry, issuing country…"
              disabled={busy}
            />
          </>
        )}

        {kind === 'secure_note' && (
          <>
            <TextField
              label="Title"
              value={fields.title}
              onChange={(v) => update('title', v)}
              required
              disabled={busy}
            />
            <AreaField
              label="Note"
              value={fields.body}
              onChange={(v) => update('body', v)}
              required
              disabled={busy}
            />
          </>
        )}

        {kind === 'file' && (
          <>
            <label className="field">
              <span>File (max 5 MB)</span>
              <input
                type="file"
                onChange={(e) => handleFileChange(e.target.files)}
                disabled={busy}
                required={!fields.dataBase64}
              />
              <span className="file-label">{fileLabel}</span>
            </label>
          </>
        )}

        {formError && (
          <p className="error" role="alert">
            {formError}
          </p>
        )}

        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      </form>
  )

  if (variant === 'sheet') {
    return form
  }

  return (
    <section className="panel">
      <h2>Add secret</h2>
      {form}
    </section>
  )
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  required,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  disabled?: boolean
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
      />
    </label>
  )
}

function AreaField({
  label,
  value,
  onChange,
  placeholder,
  required,
  disabled,
  mono,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  disabled?: boolean
  mono?: boolean
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        rows={mono ? 5 : 3}
        className={mono ? 'mono' : undefined}
      />
    </label>
  )
}

function buildPayload(
  kind: SecretKind,
  fields: ReturnType<typeof emptyFields>,
): SecretPayloadMap[SecretKind] {
  switch (kind) {
    case 'login':
      return {
        site: fields.site.trim(),
        username: fields.username.trim(),
        password: fields.password,
      }
    case 'passkey':
      return {
        site: fields.site.trim(),
        username: fields.username.trim(),
        credentialId: fields.credentialId.trim(),
        userHandle: fields.userHandle.trim(),
        notes: fields.notes.trim(),
      }
    case 'api_key':
      return {
        service: fields.service.trim(),
        keyName: fields.keyName.trim(),
        apiKey: fields.apiKey.trim(),
        notes: fields.notes.trim(),
      }
    case 'ssh_key':
      return {
        label: fields.label.trim(),
        publicKey: fields.publicKey.trim(),
        privateKey: fields.privateKey.trim(),
        passphrase: fields.passphrase,
      }
    case 'license_key':
      return {
        product: fields.product.trim(),
        licenseKey: fields.licenseKey.trim(),
        owner: fields.owner.trim(),
        notes: fields.notes.trim(),
      }
    case 'wifi':
      return {
        ssid: fields.ssid.trim(),
        password: fields.password,
        security: fields.security,
        notes: fields.notes.trim(),
      }
    case 'recovery_codes':
      return {
        service: fields.service.trim(),
        codes: fields.codes.trim(),
        notes: fields.notes.trim(),
      }
    case 'identity':
      return {
        documentType: fields.documentType.trim(),
        fullName: fields.fullName.trim(),
        documentNumber: fields.documentNumber.trim(),
        details: fields.details.trim(),
      }
    case 'secure_note':
      return {
        title: fields.title.trim(),
        body: fields.body,
      }
    case 'file':
      if (!fields.dataBase64 || !fields.fileName) {
        throw new Error('Choose a file to encrypt.')
      }
      return {
        fileName: fields.fileName,
        mimeType: fields.mimeType || 'application/octet-stream',
        dataBase64: fields.dataBase64,
      }
  }
}

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}
