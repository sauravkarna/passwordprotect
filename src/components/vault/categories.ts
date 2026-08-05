import type { SecretKind } from '../../types/secrets'
import { SECRET_KIND_LABELS, SECRET_KINDS } from '../../types/secrets'

export type NavView = 'vault' | 'recent' | 'settings'

export const SIDEBAR_KINDS: {
  kind: SecretKind
  shortLabel: string
  emoji: string
}[] = [
  { kind: 'login', shortLabel: 'Websites', emoji: '🌐' },
  { kind: 'passkey', shortLabel: 'Passkeys', emoji: '🔐' },
  { kind: 'api_key', shortLabel: 'API Keys', emoji: '🔑' },
  { kind: 'ssh_key', shortLabel: 'SSH Keys', emoji: '🗝️' },
  { kind: 'license_key', shortLabel: 'Licenses', emoji: '💳' },
  { kind: 'wifi', shortLabel: 'Wi-Fi', emoji: '📶' },
  { kind: 'recovery_codes', shortLabel: 'Recovery', emoji: '🛡️' },
  { kind: 'identity', shortLabel: 'Identity', emoji: '🪪' },
  { kind: 'secure_note', shortLabel: 'Notes', emoji: '📝' },
  { kind: 'file', shortLabel: 'Files', emoji: '📎' },
]

export function getKindShortLabel(kind: SecretKind): string {
  return SIDEBAR_KINDS.find((item) => item.kind === kind)?.shortLabel ?? SECRET_KIND_LABELS[kind]
}

export function getKindEmoji(kind: SecretKind): string {
  return SIDEBAR_KINDS.find((item) => item.kind === kind)?.emoji ?? '🔒'
}

export function countByKind(
  entries: { kind: SecretKind }[],
): Record<SecretKind, number> {
  const counts = Object.fromEntries(
    SECRET_KINDS.map((kind) => [kind, 0]),
  ) as Record<SecretKind, number>
  for (const entry of entries) {
    counts[entry.kind] += 1
  }
  return counts
}

export function getKindBadgeClass(kind: SecretKind): string {
  switch (kind) {
    case 'login':
    case 'passkey':
      return 'badge-blue'
    case 'api_key':
    case 'ssh_key':
      return 'badge-purple'
    case 'license_key':
      return 'badge-orange'
    case 'wifi':
      return 'badge-teal'
    case 'secure_note':
    case 'recovery_codes':
      return 'badge-gray'
    case 'identity':
      return 'badge-green'
    case 'file':
      return 'badge-slate'
    default:
      return 'badge-gray'
  }
}
