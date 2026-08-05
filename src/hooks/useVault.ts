import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  buildBackupFile,
  readBackupFromFile,
} from '../backup/backupFormat'
import {
  deliverBackup,
  type ExportDestination,
} from '../backup/exportBackup'
import { toUserSafeError, VaultIntegrityError } from '../crypto/errors'
import {
  assertSupportedFormatVersion,
  base64ToBytes,
  bytesToBase64,
  createVerifier,
  decryptText,
  deriveVaultKey,
  encryptText,
  generateSalt,
  VAULT_FORMAT_VERSION,
  verifyMasterPassword,
} from '../crypto/vaultCrypto'
import {
  createVaultMeta,
  deleteEntry,
  ensureMetaFormat,
  getVaultMeta,
  listEntries,
  listRawEntries,
  putEntry,
  replaceVaultFromBackup,
  saveVaultMeta,
  type VaultEntryRecord,
} from '../db/vaultDb'
import { cancelClipboardClear } from '../security/clipboard'
import {
  getEntrySubtitle,
  getEntryTitle,
  type FilePayload,
  type LoginPayload,
  type SecretKind,
  type SecretPayload,
  type SecretPayloadMap,
} from '../types/secrets'
import { useIdleLock } from './useIdleLock'

export type VaultStatus = 'loading' | 'needs-setup' | 'locked' | 'unlocked'

export type KindFilter = 'all' | SecretKind

const MAX_FILE_BYTES = 5 * 1024 * 1024
/** Lock the vault after this much idle time (also when tab stays hidden). */
export const AUTO_LOCK_MS = 5 * 60 * 1000

export function useVault() {
  const [status, setStatus] = useState<VaultStatus>('loading')
  const [key, setKey] = useState<CryptoKey | null>(null)
  const [entries, setEntries] = useState<VaultEntryRecord[]>([])
  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [hasVault, setHasVault] = useState(false)

  const refreshEntries = useCallback(async () => {
    const all = await listEntries()
    setEntries(all)
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const meta = await getVaultMeta()
        if (cancelled) return
        if (meta) {
          setHasVault(true)
          try {
            assertSupportedFormatVersion(meta.formatVersion)
          } catch (err) {
            setError(toUserSafeError(err, 'Unsupported vault format.'))
          }
          setStatus('locked')
        } else {
          setHasVault(false)
          setStatus('needs-setup')
        }
      } catch {
        if (!cancelled) {
          setError('Could not open local vault storage.')
          setHasVault(false)
          setStatus('needs-setup')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const lock = useCallback(() => {
    setKey(null)
    setEntries([])
    setSearch('')
    setKindFilter('all')
    setError(null)
    setStatus('locked')
    cancelClipboardClear()
  }, [])

  useIdleLock(status === 'unlocked', AUTO_LOCK_MS, lock)

  const setup = useCallback(async (password: string) => {
    setBusy(true)
    setError(null)
    try {
      if (password.length < 8) {
        throw new Error('Master password must be at least 8 characters.')
      }
      const existing = await getVaultMeta()
      if (existing) {
        throw new Error('Vault already exists. Unlock instead.')
      }

      const salt = generateSalt()
      const vaultKey = await deriveVaultKey(password, salt)
      const verifier = await createVerifier(vaultKey)

      await saveVaultMeta(
        createVaultMeta({
          salt: bytesToBase64(salt),
          verifierCiphertext: verifier.ciphertext,
          verifierIv: verifier.iv,
        }),
      )

      setHasVault(true)
      setKey(vaultKey)
      await refreshEntries()
      setStatus('unlocked')
    } catch (err) {
      setError(toUserSafeError(err, 'Setup failed.'))
      throw err
    } finally {
      setBusy(false)
    }
  }, [refreshEntries])

  const unlock = useCallback(async (password: string) => {
    setBusy(true)
    setError(null)
    try {
      const meta = await getVaultMeta()
      if (!meta) {
        throw new Error('No vault found. Create a master password first.')
      }

      assertSupportedFormatVersion(meta.formatVersion)

      const vaultKey = await deriveVaultKey(password, base64ToBytes(meta.salt))
      const ok = await verifyMasterPassword(
        vaultKey,
        meta.verifierCiphertext,
        meta.verifierIv,
      )
      if (!ok) {
        throw new VaultIntegrityError()
      }

      await ensureMetaFormat(meta)

      setHasVault(true)
      setKey(vaultKey)
      await refreshEntries()
      setStatus('unlocked')
    } catch (err) {
      setError(toUserSafeError(err, 'Unlock failed.'))
      throw err
    } finally {
      setBusy(false)
    }
  }, [refreshEntries])

  /**
   * Export encrypted vault bytes only — does not use the session key
   * and never decrypts entry payloads.
   */
  const exportBackup = useCallback(async (destination: ExportDestination) => {
    setBusy(true)
    setError(null)
    try {
      const meta = await getVaultMeta()
      if (!meta) {
        throw new Error('Nothing to export — create a vault first.')
      }
      const rawEntries = await listRawEntries()
      const backup = buildBackupFile(meta, rawEntries)
      await deliverBackup(backup, destination)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err
      setError(toUserSafeError(err, 'Could not export backup.'))
      throw err
    } finally {
      setBusy(false)
    }
  }, [])

  /**
   * Import an encrypted backup. Verifies the master password against the
   * backup verifier, then writes ciphertext as-is into local storage.
   */
  const importBackup = useCallback(
    async (file: File, masterPassword: string) => {
      setBusy(true)
      setError(null)
      try {
        const backup = await readBackupFromFile(file)
        assertSupportedFormatVersion(
          backup.encryption.vaultFormatVersion ?? backup.meta.formatVersion,
        )

        const kdfId = backup.meta.kdf ?? backup.encryption.kdf
        if (kdfId !== 'PBKDF2-SHA256') {
          throw new Error(
            `This backup uses KDF "${kdfId}", which this app version cannot open. Update the app to import it.`,
          )
        }

        const vaultKey = await deriveVaultKey(
          masterPassword,
          base64ToBytes(backup.meta.salt),
        )
        const ok = await verifyMasterPassword(
          vaultKey,
          backup.meta.verifierCiphertext,
          backup.meta.verifierIv,
        )
        if (!ok) {
          throw new VaultIntegrityError()
        }

        await replaceVaultFromBackup({
          meta: {
            formatVersion:
              backup.meta.formatVersion ??
              backup.encryption.vaultFormatVersion,
            kdf: backup.meta.kdf ?? backup.encryption.kdf,
            cipher: backup.meta.cipher ?? backup.encryption.cipher,
            salt: backup.meta.salt,
            verifierCiphertext: backup.meta.verifierCiphertext,
            verifierIv: backup.meta.verifierIv,
            createdAt: backup.meta.createdAt,
            updatedAt: backup.meta.updatedAt,
          },
          entries: backup.entries,
        })

        setHasVault(true)
        setKey(vaultKey)
        setSearch('')
        setKindFilter('all')
        await refreshEntries()
        setStatus('unlocked')
      } catch (err) {
        setError(toUserSafeError(err, 'Could not import backup.'))
        throw err
      } finally {
        setBusy(false)
      }
    },
    [refreshEntries],
  )

  const decryptPayload = useCallback(
    async <K extends SecretKind>(
      entry: VaultEntryRecord,
    ): Promise<SecretPayloadMap[K]> => {
      if (!key) throw new Error('Vault is locked.')
      try {
        const text = await decryptText(entry.ciphertext, entry.iv, key)

        if (entry.kind === 'login') {
          try {
            const parsed = JSON.parse(text) as LoginPayload
            if (parsed && typeof parsed.password === 'string') {
              return parsed as SecretPayloadMap[K]
            }
          } catch {
            // Legacy v1 entries stored the password string only.
          }
          return {
            site: entry.site || entry.title,
            username: entry.username || entry.subtitle,
            password: text,
          } as SecretPayloadMap[K]
        }

        try {
          return JSON.parse(text) as SecretPayloadMap[K]
        } catch {
          throw new VaultIntegrityError()
        }
      } catch (err) {
        if (err instanceof VaultIntegrityError) throw err
        throw new VaultIntegrityError()
      }
    },
    [key],
  )

  const addSecret = useCallback(
    async <K extends SecretKind>(kind: K, payload: SecretPayloadMap[K]) => {
      if (!key) throw new Error('Vault is locked.')

      const title = getEntryTitle(kind, payload).trim()
      const subtitle = getEntrySubtitle(kind, payload).trim()
      if (!title) {
        throw new Error('A title or name is required.')
      }

      if (kind === 'file') {
        const file = payload as FilePayload
        const bytes = base64ToBytes(file.dataBase64)
        if (bytes.byteLength === 0) {
          throw new Error('Choose a file to encrypt.')
        }
        if (bytes.byteLength > MAX_FILE_BYTES) {
          throw new Error('File must be 5 MB or smaller.')
        }
      }

      setBusy(true)
      setError(null)
      try {
        const encrypted = await encryptText(JSON.stringify(payload), key)
        const entry: VaultEntryRecord = {
          id: crypto.randomUUID(),
          kind,
          title,
          subtitle,
          ciphertext: encrypted.ciphertext,
          iv: encrypted.iv,
          createdAt: Date.now(),
          formatVersion: VAULT_FORMAT_VERSION,
        }

        if (kind === 'login') {
          const login = payload as LoginPayload
          entry.site = login.site
          entry.username = login.username
        }

        if (kind === 'file') {
          const file = payload as FilePayload
          entry.fileName = file.fileName
          entry.fileMime = file.mimeType
          entry.fileSize = base64ToBytes(file.dataBase64).byteLength
        }

        await putEntry(entry)
        await refreshEntries()
      } catch (err) {
        setError(toUserSafeError(err, 'Could not save entry.'))
        throw err
      } finally {
        setBusy(false)
      }
    },
    [key, refreshEntries],
  )

  const removeEntry = useCallback(
    async (id: string) => {
      setBusy(true)
      setError(null)
      try {
        await deleteEntry(id)
        await refreshEntries()
      } catch (err) {
        setError(toUserSafeError(err, 'Could not delete entry.'))
        throw err
      } finally {
        setBusy(false)
      }
    },
    [refreshEntries],
  )

  const revealPayload = useCallback(
    async (entry: VaultEntryRecord): Promise<SecretPayload> => {
      try {
        return await decryptPayload(entry)
      } catch (err) {
        const message = toUserSafeError(err, 'Could not decrypt this item.')
        setError(message)
        throw err
      }
    },
    [decryptPayload],
  )

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    return entries.filter((entry) => {
      if (kindFilter !== 'all' && entry.kind !== kindFilter) return false
      if (!q) return true
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q) ||
        entry.kind.toLowerCase().includes(q) ||
        (entry.site?.toLowerCase().includes(q) ?? false) ||
        (entry.username?.toLowerCase().includes(q) ?? false) ||
        (entry.fileName?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [entries, search, kindFilter])

  return {
    status,
    hasVault,
    entries: filteredEntries,
    allEntries: entries,
    entryCount: entries.length,
    search,
    setSearch,
    kindFilter,
    setKindFilter,
    error,
    busy,
    setup,
    unlock,
    lock,
    addSecret,
    removeEntry,
    revealPayload,
    exportBackup,
    importBackup,
  }
}

export { MAX_FILE_BYTES }
