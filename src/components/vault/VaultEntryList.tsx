import type { VaultEntryRecord } from '../../db/vaultDb'
import { SECRET_KIND_LABELS } from '../../types/secrets'
import { formatRelativeTime, getEntryInitials } from '../../utils/format'
import { getKindBadgeClass, getKindShortLabel } from './categories'
import { CopyIcon } from './Icons'

type VaultEntryListProps = {
  entries: VaultEntryRecord[]
  selectedId: string | null
  copiedId: string | null
  emptyMessage: string
  onSelect: (entry: VaultEntryRecord) => void
  onCopy: (entry: VaultEntryRecord) => void
}

export function VaultEntryList({
  entries,
  selectedId,
  copiedId,
  emptyMessage,
  onSelect,
  onCopy,
}: VaultEntryListProps) {
  if (entries.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-title">No items found</p>
        <p className="muted">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div className="entry-table-wrap">
      <div className="entry-table-head">
        <span>Name</span>
        <span>Category</span>
        <span>Added</span>
        <span>Actions</span>
      </div>
      <ul className="entry-table">
        {entries.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              className={`entry-row${selectedId === entry.id ? ' selected' : ''}`}
              onClick={() => onSelect(entry)}
            >
              <div className="entry-name-cell">
                <span className="entry-avatar" aria-hidden="true">
                  {getEntryInitials(entry.title)}
                </span>
                <span className="entry-name-text">
                  <strong>{entry.title}</strong>
                  <span className="entry-subtitle">{entry.subtitle}</span>
                </span>
              </div>
              <span className={`type-badge ${getKindBadgeClass(entry.kind)}`}>
                {getKindShortLabel(entry.kind)}
              </span>
              <span className="entry-time">{formatRelativeTime(entry.createdAt)}</span>
              <span className="entry-row-actions">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Copy ${entry.title}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    onCopy(entry)
                  }}
                >
                  <CopyIcon className="icon-btn-svg" />
                </button>
                <span className="copy-hint">
                  {copiedId === entry.id ? 'Copied' : ''}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function VaultEntryCards({
  entries,
  selectedId,
  emptyMessage,
  onSelect,
}: Omit<VaultEntryListProps, 'onCopy' | 'copiedId'>) {
  if (entries.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-title">No items found</p>
        <p className="muted">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <ul className="entry-cards">
      {entries.map((entry) => (
        <li key={entry.id}>
          <button
            type="button"
            className={`entry-card${selectedId === entry.id ? ' selected' : ''}`}
            onClick={() => onSelect(entry)}
          >
            <span className="entry-avatar" aria-hidden="true">
              {getEntryInitials(entry.title)}
            </span>
            <span className="entry-card-body">
              <strong>{entry.title}</strong>
              <span className="entry-subtitle">{entry.subtitle}</span>
              <span className="entry-card-meta">
                <span className={`type-badge ${getKindBadgeClass(entry.kind)}`}>
                  {SECRET_KIND_LABELS[entry.kind]}
                </span>
                <span className="entry-time">{formatRelativeTime(entry.createdAt)}</span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
