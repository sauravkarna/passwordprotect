import type { VaultEntryRecord } from '../../db/vaultDb'
import { countByKind } from './categories'
import { ShieldIcon, LockIcon, ClockIcon } from './Icons'

type VaultStatsProps = {
  allEntries: VaultEntryRecord[]
}

export function VaultStats({ allEntries }: VaultStatsProps) {
  const counts = countByKind(allEntries)
  const loginCount = counts.login + counts.passkey
  const keyCount = counts.api_key + counts.ssh_key + counts.license_key
  const noteCount = counts.secure_note + counts.recovery_codes
  const recentCount = allEntries.filter(
    (entry) => Date.now() - entry.createdAt < 7 * 24 * 60 * 60 * 1000,
  ).length

  const stats = [
    {
      label: 'Total Items',
      value: allEntries.length,
      icon: ShieldIcon,
      tone: 'blue',
    },
    {
      label: 'Logins',
      value: loginCount,
      icon: LockIcon,
      tone: 'green',
    },
    {
      label: 'Keys & Licenses',
      value: keyCount,
      icon: ShieldIcon,
      tone: 'orange',
    },
    {
      label: 'Added This Week',
      value: recentCount,
      icon: ClockIcon,
      tone: 'purple',
    },
    {
      label: 'Notes',
      value: noteCount,
      icon: ShieldIcon,
      tone: 'gray',
      hideOnDesktop: true,
    },
  ]

  return (
    <div className="vault-stats">
      {stats.map(({ label, value, icon: Icon, tone, hideOnDesktop }) => (
        <article
          key={label}
          className={`stat-card stat-${tone}${hideOnDesktop ? ' hide-desktop' : ''}`}
        >
          <div className="stat-icon-wrap">
            <Icon className="stat-icon" />
          </div>
          <div>
            <p className="stat-value">{value}</p>
            <p className="stat-label">{label}</p>
          </div>
        </article>
      ))}
    </div>
  )
}
