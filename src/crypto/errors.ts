/** Thrown when AES-GCM authentication fails or vault data cannot be decrypted. */
export class VaultIntegrityError extends Error {
  constructor(
    message = 'Vault appears to be corrupted or the master password is incorrect.',
  ) {
    super(message)
    this.name = 'VaultIntegrityError'
  }
}

export function toUserSafeError(err: unknown, fallback: string): string {
  if (err instanceof VaultIntegrityError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}
