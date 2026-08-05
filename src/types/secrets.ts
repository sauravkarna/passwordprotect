export const SECRET_KINDS = [
  'login',
  'passkey',
  'api_key',
  'ssh_key',
  'license_key',
  'wifi',
  'recovery_codes',
  'identity',
  'secure_note',
  'file',
] as const

export type SecretKind = (typeof SECRET_KINDS)[number]

export const SECRET_KIND_LABELS: Record<SecretKind, string> = {
  login: 'Login / Password',
  passkey: 'Passkey',
  api_key: 'API Key',
  ssh_key: 'SSH Key',
  license_key: 'License Key',
  wifi: 'Wi-Fi',
  recovery_codes: 'Recovery Codes',
  identity: 'Identity Document',
  secure_note: 'Secure Note',
  file: 'Encrypted File',
}

export type LoginPayload = {
  site: string
  username: string
  password: string
}

export type PasskeyPayload = {
  site: string
  username: string
  credentialId: string
  userHandle: string
  notes: string
}

export type ApiKeyPayload = {
  service: string
  keyName: string
  apiKey: string
  notes: string
}

export type SshKeyPayload = {
  label: string
  publicKey: string
  privateKey: string
  passphrase: string
}

export type LicenseKeyPayload = {
  product: string
  licenseKey: string
  owner: string
  notes: string
}

export type WifiPayload = {
  ssid: string
  password: string
  security: string
  notes: string
}

export type RecoveryCodesPayload = {
  service: string
  codes: string
  notes: string
}

export type IdentityPayload = {
  documentType: string
  fullName: string
  documentNumber: string
  details: string
}

export type SecureNotePayload = {
  title: string
  body: string
}

export type FilePayload = {
  fileName: string
  mimeType: string
  dataBase64: string
}

export type SecretPayloadMap = {
  login: LoginPayload
  passkey: PasskeyPayload
  api_key: ApiKeyPayload
  ssh_key: SshKeyPayload
  license_key: LicenseKeyPayload
  wifi: WifiPayload
  recovery_codes: RecoveryCodesPayload
  identity: IdentityPayload
  secure_note: SecureNotePayload
  file: FilePayload
}

export type SecretPayload = SecretPayloadMap[SecretKind]

export function getEntryTitle(kind: SecretKind, payload: SecretPayload): string {
  switch (kind) {
    case 'login':
      return (payload as LoginPayload).site
    case 'passkey':
      return (payload as PasskeyPayload).site
    case 'api_key':
      return (payload as ApiKeyPayload).service
    case 'ssh_key':
      return (payload as SshKeyPayload).label
    case 'license_key':
      return (payload as LicenseKeyPayload).product
    case 'wifi':
      return (payload as WifiPayload).ssid
    case 'recovery_codes':
      return (payload as RecoveryCodesPayload).service
    case 'identity':
      return (payload as IdentityPayload).documentType
    case 'secure_note':
      return (payload as SecureNotePayload).title
    case 'file':
      return (payload as FilePayload).fileName
  }
}

export function getEntrySubtitle(kind: SecretKind, payload: SecretPayload): string {
  switch (kind) {
    case 'login':
      return (payload as LoginPayload).username
    case 'passkey':
      return (payload as PasskeyPayload).username
    case 'api_key':
      return (payload as ApiKeyPayload).keyName
    case 'ssh_key':
      return 'SSH private key'
    case 'license_key':
      return (payload as LicenseKeyPayload).owner
    case 'wifi':
      return (payload as WifiPayload).security || 'Wi-Fi network'
    case 'recovery_codes':
      return 'Recovery codes'
    case 'identity':
      return (payload as IdentityPayload).fullName
    case 'secure_note':
      return 'Secure note'
    case 'file': {
      const file = payload as FilePayload
      return file.mimeType || 'Encrypted file'
    }
  }
}

export function payloadToRevealText(kind: SecretKind, payload: SecretPayload): string {
  switch (kind) {
    case 'login':
      return (payload as LoginPayload).password
    case 'passkey': {
      const p = payload as PasskeyPayload
      return [
        `Credential ID: ${p.credentialId}`,
        p.userHandle ? `User handle: ${p.userHandle}` : '',
        p.notes ? `Notes:\n${p.notes}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    }
    case 'api_key':
      return (payload as ApiKeyPayload).apiKey
    case 'ssh_key': {
      const p = payload as SshKeyPayload
      return [
        p.publicKey ? `Public key:\n${p.publicKey}` : '',
        `Private key:\n${p.privateKey}`,
        p.passphrase ? `Passphrase: ${p.passphrase}` : '',
      ]
        .filter(Boolean)
        .join('\n\n')
    }
    case 'license_key':
      return (payload as LicenseKeyPayload).licenseKey
    case 'wifi':
      return (payload as WifiPayload).password
    case 'recovery_codes':
      return (payload as RecoveryCodesPayload).codes
    case 'identity': {
      const p = payload as IdentityPayload
      return [
        `Name: ${p.fullName}`,
        `Number: ${p.documentNumber}`,
        p.details ? `Details:\n${p.details}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    }
    case 'secure_note':
      return (payload as SecureNotePayload).body
    case 'file':
      return (payload as FilePayload).fileName
  }
}

export function payloadToCopyText(kind: SecretKind, payload: SecretPayload): string {
  switch (kind) {
    case 'login':
      return (payload as LoginPayload).password
    case 'api_key':
      return (payload as ApiKeyPayload).apiKey
    case 'license_key':
      return (payload as LicenseKeyPayload).licenseKey
    case 'wifi':
      return (payload as WifiPayload).password
    case 'ssh_key':
      return (payload as SshKeyPayload).privateKey
    case 'recovery_codes':
      return (payload as RecoveryCodesPayload).codes
    case 'secure_note':
      return (payload as SecureNotePayload).body
    case 'passkey':
      return (payload as PasskeyPayload).credentialId
    case 'identity':
      return (payload as IdentityPayload).documentNumber
    case 'file':
      return (payload as FilePayload).fileName
  }
}
