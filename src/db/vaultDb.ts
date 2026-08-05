import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { SecretKind } from '../types/secrets'
import {
  CIPHER_ID,
  KDF_ID,
  VAULT_FORMAT_VERSION,
} from '../crypto/vaultCrypto'

export type VaultMeta = {
  id: 'meta'
  /** Absent on legacy vaults created before format versioning (treated as 1). */
  formatVersion?: number
  kdf?: typeof KDF_ID | string
  cipher?: typeof CIPHER_ID | string
  salt: string
  verifierCiphertext: string
  verifierIv: string
  createdAt: number
  updatedAt?: number
}

/** Legacy password-only records from the first release. */
export type LegacyVaultEntryRecord = {
  id: string
  site: string
  username: string
  ciphertext: string
  iv: string
  createdAt: number
  kind?: undefined
  title?: undefined
  subtitle?: undefined
  formatVersion?: undefined
}

export type VaultEntryRecord = {
  id: string
  kind: SecretKind
  title: string
  subtitle: string
  ciphertext: string
  iv: string
  createdAt: number
  formatVersion?: number
  /** Present on login entries for search compatibility. */
  site?: string
  username?: string
  fileName?: string
  fileMime?: string
  fileSize?: number
}

export type StoredVaultEntry = VaultEntryRecord | LegacyVaultEntryRecord

interface VaultDbSchema extends DBSchema {
  meta: {
    key: string
    value: VaultMeta
  }
  entries: {
    key: string
    value: StoredVaultEntry
    indexes: {
      'by-site': string
      'by-username': string
    }
  }
}

const DB_NAME = 'password-protect-vault'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<VaultDbSchema>> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<VaultDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('entries')) {
          const entries = db.createObjectStore('entries', { keyPath: 'id' })
          entries.createIndex('by-site', 'site')
          entries.createIndex('by-username', 'username')
        }
      },
    }).catch((err) => {
      dbPromise = null
      throw err
    })
  }
  return dbPromise
}

export function isLegacyEntry(
  entry: StoredVaultEntry,
): entry is LegacyVaultEntryRecord {
  return !entry.kind
}

export function normalizeEntry(entry: StoredVaultEntry): VaultEntryRecord {
  if (!isLegacyEntry(entry)) {
    return entry
  }
  return {
    id: entry.id,
    kind: 'login',
    title: entry.site,
    subtitle: entry.username,
    ciphertext: entry.ciphertext,
    iv: entry.iv,
    createdAt: entry.createdAt,
    site: entry.site,
    username: entry.username,
    formatVersion: 1,
  }
}

export function createVaultMeta(partial: {
  salt: string
  verifierCiphertext: string
  verifierIv: string
}): VaultMeta {
  const now = Date.now()
  return {
    id: 'meta',
    formatVersion: VAULT_FORMAT_VERSION,
    kdf: KDF_ID,
    cipher: CIPHER_ID,
    salt: partial.salt,
    verifierCiphertext: partial.verifierCiphertext,
    verifierIv: partial.verifierIv,
    createdAt: now,
    updatedAt: now,
  }
}

/** Stamp format metadata onto older vaults after a successful unlock. */
export async function ensureMetaFormat(meta: VaultMeta): Promise<VaultMeta> {
  if (
    meta.formatVersion === VAULT_FORMAT_VERSION &&
    meta.kdf === KDF_ID &&
    meta.cipher === CIPHER_ID
  ) {
    return meta
  }

  const next: VaultMeta = {
    ...meta,
    formatVersion: meta.formatVersion ?? VAULT_FORMAT_VERSION,
    kdf: meta.kdf ?? KDF_ID,
    cipher: meta.cipher ?? CIPHER_ID,
    updatedAt: Date.now(),
  }
  await saveVaultMeta(next)
  return next
}

export async function getVaultMeta(): Promise<VaultMeta | undefined> {
  const db = await getDb()
  return db.get('meta', 'meta')
}

export async function saveVaultMeta(meta: VaultMeta): Promise<void> {
  const db = await getDb()
  await db.put('meta', meta)
}

export async function listEntries(): Promise<VaultEntryRecord[]> {
  const db = await getDb()
  const entries = await db.getAll('entries')
  return entries.map(normalizeEntry).sort((a, b) => b.createdAt - a.createdAt)
}

/** Raw stored records for encrypted export (no normalization/decryption). */
export async function listRawEntries(): Promise<StoredVaultEntry[]> {
  const db = await getDb()
  return db.getAll('entries')
}

export async function putEntry(entry: VaultEntryRecord): Promise<void> {
  const db = await getDb()
  await db.put('entries', {
    ...entry,
    formatVersion: entry.formatVersion ?? VAULT_FORMAT_VERSION,
  })
}

export async function deleteEntry(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('entries', id)
}

/**
 * Replace the entire local vault with backup contents.
 * Writes encrypted meta + entries as-is (still ciphertext).
 */
export async function replaceVaultFromBackup(input: {
  meta: Omit<VaultMeta, 'id'> & Partial<Pick<VaultMeta, 'id'>>
  entries: StoredVaultEntry[]
}): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['meta', 'entries'], 'readwrite')
  await tx.objectStore('meta').clear()
  await tx.objectStore('entries').clear()

  const meta: VaultMeta = {
    id: 'meta',
    formatVersion: input.meta.formatVersion ?? VAULT_FORMAT_VERSION,
    kdf: input.meta.kdf ?? KDF_ID,
    cipher: input.meta.cipher ?? CIPHER_ID,
    salt: input.meta.salt,
    verifierCiphertext: input.meta.verifierCiphertext,
    verifierIv: input.meta.verifierIv,
    createdAt: input.meta.createdAt,
    updatedAt: Date.now(),
  }
  await tx.objectStore('meta').put(meta)

  for (const entry of input.entries) {
    await tx.objectStore('entries').put(entry)
  }

  await tx.done
}
