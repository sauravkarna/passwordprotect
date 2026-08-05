import {
  CIPHER_ID,
  IV_BYTES,
  KDF_ID,
  MAX_SUPPORTED_FORMAT_VERSION,
  PBKDF2_ITERATIONS,
  SALT_BYTES,
  VAULT_FORMAT_VERSION,
  assertSupportedFormatVersion,
} from '../crypto/vaultCrypto'
import type { StoredVaultEntry, VaultMeta } from '../db/vaultDb'

/** Backup file container version (independent of vault crypto format). */
export const BACKUP_FORMAT_VERSION = 1
export const BACKUP_APP_ID = 'PasswordProtect'
export const BACKUP_MIME = 'application/json'
export const BACKUP_EXTENSION = '.ppvault.json'

export type BackupEncryptionMeta = {
  vaultFormatVersion: number
  kdf: string
  kdfParams: {
    name: 'PBKDF2'
    hash: 'SHA-256'
    iterations: number
    saltBytes: number
  }
  cipher: string
  cipherParams: {
    name: 'AES-GCM'
    keyLength: number
    ivBytes: number
  }
}

export type VaultBackupFile = {
  app: typeof BACKUP_APP_ID
  backupFormatVersion: number
  exportedAt: string
  /** Crypto scheme metadata for future upgrades / migrations. */
  encryption: BackupEncryptionMeta
  /** Encrypted vault header — copied as stored, never re-encrypted for export. */
  meta: {
    formatVersion?: number
    kdf?: string
    cipher?: string
    salt: string
    verifierCiphertext: string
    verifierIv: string
    createdAt: number
    updatedAt?: number
  }
  /** Encrypted entries exactly as stored in IndexedDB. */
  entries: StoredVaultEntry[]
}

export function buildEncryptionMeta(
  meta: VaultMeta,
): BackupEncryptionMeta {
  return {
    vaultFormatVersion: meta.formatVersion ?? VAULT_FORMAT_VERSION,
    kdf: meta.kdf ?? KDF_ID,
    kdfParams: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: PBKDF2_ITERATIONS,
      saltBytes: SALT_BYTES,
    },
    cipher: meta.cipher ?? CIPHER_ID,
    cipherParams: {
      name: 'AES-GCM',
      keyLength: 256,
      ivBytes: IV_BYTES,
    },
  }
}

/**
 * Build an export payload from already-encrypted vault records.
 * Does not decrypt anything and does not require the master key.
 */
export function buildBackupFile(
  meta: VaultMeta,
  entries: StoredVaultEntry[],
): VaultBackupFile {
  return {
    app: BACKUP_APP_ID,
    backupFormatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    encryption: buildEncryptionMeta(meta),
    meta: {
      formatVersion: meta.formatVersion,
      kdf: meta.kdf,
      cipher: meta.cipher,
      salt: meta.salt,
      verifierCiphertext: meta.verifierCiphertext,
      verifierIv: meta.verifierIv,
      createdAt: meta.createdAt,
      updatedAt: meta.updatedAt,
    },
    entries: entries.map((entry) => ({ ...entry })),
  }
}

export function defaultBackupFileName(): string {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  return `passwordprotect-backup-${stamp}${BACKUP_EXTENSION}`
}

export function parseBackupFile(raw: unknown): VaultBackupFile {
  if (!raw || typeof raw !== 'object') {
    throw new Error('This file is not a valid PasswordProtect backup.')
  }
  const data = raw as Partial<VaultBackupFile>

  if (data.app !== BACKUP_APP_ID) {
    throw new Error('This file is not a PasswordProtect backup.')
  }
  if (typeof data.backupFormatVersion !== 'number') {
    throw new Error('Backup is missing a format version.')
  }
  if (data.backupFormatVersion > BACKUP_FORMAT_VERSION) {
    throw new Error(
      `This backup uses format v${data.backupFormatVersion}, which is newer than this app supports (v${BACKUP_FORMAT_VERSION}). Update the app to import it.`,
    )
  }
  if (data.backupFormatVersion < 1) {
    throw new Error('Backup format version is invalid.')
  }
  if (!data.encryption || typeof data.encryption !== 'object') {
    throw new Error('Backup is missing encryption metadata.')
  }
  if (!data.meta?.salt || !data.meta.verifierCiphertext || !data.meta.verifierIv) {
    throw new Error('Backup is missing vault encryption headers.')
  }
  if (!Array.isArray(data.entries)) {
    throw new Error('Backup is missing vault entries.')
  }

  const vaultFormat =
    data.encryption.vaultFormatVersion ?? data.meta.formatVersion ?? 1
  assertSupportedFormatVersion(vaultFormat)

  if (vaultFormat > MAX_SUPPORTED_FORMAT_VERSION) {
    throw new Error(
      `This backup uses vault crypto v${vaultFormat}, which this app cannot open.`,
    )
  }

  for (const entry of data.entries) {
    if (
      !entry ||
      typeof entry !== 'object' ||
      typeof (entry as StoredVaultEntry).id !== 'string' ||
      typeof (entry as StoredVaultEntry).ciphertext !== 'string' ||
      typeof (entry as StoredVaultEntry).iv !== 'string'
    ) {
      throw new Error('Backup contains an invalid encrypted entry.')
    }
  }

  return data as VaultBackupFile
}

export async function readBackupFromFile(file: File): Promise<VaultBackupFile> {
  const text = await file.text()
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Could not read backup file. Expected a JSON vault backup.')
  }
  return parseBackupFile(parsed)
}
