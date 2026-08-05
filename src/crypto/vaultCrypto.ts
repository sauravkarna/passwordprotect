import { VaultIntegrityError } from './errors'

/** Current on-disk vault format written by this app. */
export const VAULT_FORMAT_VERSION = 2

/** Highest format version this build can open. */
export const MAX_SUPPORTED_FORMAT_VERSION = 2

export const KDF_ID = 'PBKDF2-SHA256' as const
export const CIPHER_ID = 'AES-256-GCM' as const

export const PBKDF2_ITERATIONS = 310_000
export const SALT_BYTES = 16
export const IV_BYTES = 12
const VERIFIER_PLAINTEXT = 'password-protect-vault-v1'

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

export function generateSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(SALT_BYTES))
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function importPasswordKey(password: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
}

export async function deriveVaultKey(
  password: string,
  salt: Uint8Array,
): Promise<CryptoKey> {
  const passwordKey = await importPasswordKey(password)
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toBufferSource(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    passwordKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function createVerifier(key: CryptoKey): Promise<{
  ciphertext: string
  iv: string
}> {
  return encryptText(VERIFIER_PLAINTEXT, key)
}

export async function verifyMasterPassword(
  key: CryptoKey,
  ciphertext: string,
  iv: string,
): Promise<boolean> {
  try {
    const plaintext = await decryptText(ciphertext, iv, key)
    return plaintext === VERIFIER_PLAINTEXT
  } catch (err) {
    if (err instanceof VaultIntegrityError) return false
    return false
  }
}

export function assertSupportedFormatVersion(version: number | undefined): void {
  const resolved = version ?? 1
  if (resolved > MAX_SUPPORTED_FORMAT_VERSION) {
    throw new Error(
      `This vault uses format v${resolved}, which is newer than this app supports (v${MAX_SUPPORTED_FORMAT_VERSION}). Update the app to open it.`,
    )
  }
  if (resolved < 1) {
    throw new VaultIntegrityError()
  }
}

export async function encryptText(
  plaintext: string,
  key: CryptoKey,
): Promise<{ ciphertext: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    textEncoder.encode(plaintext),
  )
  return {
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
  }
}

export async function decryptText(
  ciphertext: string,
  iv: string,
  key: CryptoKey,
): Promise<string> {
  const decrypted = await decryptBytes(ciphertext, iv, key)
  return textDecoder.decode(decrypted)
}

export async function encryptBytes(
  data: Uint8Array,
  key: CryptoKey,
): Promise<{ ciphertext: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    toBufferSource(data),
  )
  return {
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
  }
}

export async function decryptBytes(
  ciphertext: string,
  iv: string,
  key: CryptoKey,
): Promise<Uint8Array> {
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toBufferSource(base64ToBytes(iv)) },
      key,
      toBufferSource(base64ToBytes(ciphertext)),
    )
    return new Uint8Array(decrypted)
  } catch {
    throw new VaultIntegrityError()
  }
}

function toBufferSource(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer
}

export type PasswordGeneratorOptions = {
  length: number
  uppercase: boolean
  lowercase: boolean
  numbers: boolean
  symbols: boolean
}

const CHARSETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{}|;:,.<>?',
} as const

export function generatePassword(options: PasswordGeneratorOptions): string {
  const pools: string[] = []
  if (options.uppercase) pools.push(CHARSETS.uppercase)
  if (options.lowercase) pools.push(CHARSETS.lowercase)
  if (options.numbers) pools.push(CHARSETS.numbers)
  if (options.symbols) pools.push(CHARSETS.symbols)

  if (pools.length === 0) {
    throw new Error('Select at least one character set')
  }

  const length = Math.min(128, Math.max(8, options.length))
  const allChars = pools.join('')
  const passwordChars: string[] = []

  // Guarantee at least one character from each selected set
  for (const pool of pools) {
    passwordChars.push(pool[secureRandomIndex(pool.length)])
  }

  while (passwordChars.length < length) {
    passwordChars.push(allChars[secureRandomIndex(allChars.length)])
  }

  // Fisher–Yates shuffle
  for (let i = passwordChars.length - 1; i > 0; i -= 1) {
    const j = secureRandomIndex(i + 1)
    ;[passwordChars[i], passwordChars[j]] = [passwordChars[j], passwordChars[i]]
  }

  return passwordChars.join('')
}

function secureRandomIndex(maxExclusive: number): number {
  const limit = Math.floor(256 / maxExclusive) * maxExclusive
  const random = new Uint8Array(1)
  let value = 0
  do {
    crypto.getRandomValues(random)
    value = random[0]
  } while (value >= limit)
  return value % maxExclusive
}
