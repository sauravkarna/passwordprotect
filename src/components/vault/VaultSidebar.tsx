import type { KindFilter } from '../../hooks/useVault'
import type { VaultEntryRecord } from '../../db/vaultDb'
import { SIDEBAR_KINDS, type NavView } from './categories'
import { CloudIcon, LockIcon, SettingsIcon, ShieldIcon, VaultIcon, ClockIcon } from './Icons'

type VaultSidebarProps = {
  entryCount: number
  kindCounts: Record<string, number>
  kindFilter: KindFilter
  activeView: NavView
  onViewChange: (view: NavView) => void
  onKindFilterChange: (value: KindFilter) => void
  onLock: () => void
  onBackupClick: () => void
  onClose?: () => void
}

export function VaultSidebar({
  entryCount,
  kindCounts,
  kindFilter,
  activeView,
  onViewChange,
  onKindFilterChange,
  onLock,
  onBackupClick,
  onClose,
}: VaultSidebarProps) {
  function selectView(view: NavView) {
    onViewChange(view)
    onClose?.()
  }

  function selectKind(kind: KindFilter) {
    onKindFilterChange(kind)
    onViewChange('vault')
    onClose?.()
  }

  return (
    <aside className="vault-sidebar">
      <div className="sidebar-brand">
        <ShieldIcon className="brand-icon" />
        <div>
          <p className="sidebar-title">Password Protect</p>
          <p className="sidebar-subtitle">Local encrypted vault</p>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Vault navigation">
        <button
          type="button"
          className={`sidebar-link${activeView === 'vault' && kindFilter === 'all' ? ' active' : ''}`}
          onClick={() => {
            onKindFilterChange('all')
            selectView('vault')
          }}
        >
          <VaultIcon className="sidebar-link-icon" />
          <span>All Items</span>
          <span className="sidebar-count">{entryCount}</span>
        </button>
        <button
          type="button"
          className={`sidebar-link${activeView === 'recent' ? ' active' : ''}`}
          onClick={() => selectView('recent')}
        >
          <ClockIcon className="sidebar-link-icon" />
          <span>Recent</span>
        </button>
        <button
          type="button"
          className={`sidebar-link${activeView === 'settings' ? ' active' : ''}`}
          onClick={() => selectView('settings')}
        >
          <SettingsIcon className="sidebar-link-icon" />
          <span>Settings</span>
        </button>
      </nav>

      <div className="sidebar-section">
        <div className="sidebar-section-head">
          <span>Categories</span>
        </div>
        <div className="sidebar-categories">
          {SIDEBAR_KINDS.map(({ kind, shortLabel, emoji }) => (
            <button
              key={kind}
              type="button"
              className={`sidebar-link category-link${activeView === 'vault' && kindFilter === kind ? ' active' : ''}`}
              onClick={() => selectKind(kind)}
            >
              <span className="category-emoji" aria-hidden="true">
                {emoji}
              </span>
              <span>{shortLabel}</span>
              <span className="sidebar-count">{kindCounts[kind] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="sidebar-promo">
        <CloudIcon className="promo-icon" />
        <p className="promo-title">Secure Backup</p>
        <p className="promo-text">Export encrypted copies to USB or cloud folders.</p>
        <button type="button" className="btn secondary promo-btn" onClick={onBackupClick}>
          Back Up Now
        </button>
      </div>

      <div className="sidebar-footer">
        <button type="button" className="sidebar-link danger-link" onClick={onLock}>
          <LockIcon className="sidebar-link-icon" />
          <span>Lock Vault</span>
        </button>
      </div>
    </aside>
  )
}

export function MobileCategoryRow({
  kindCounts,
  kindFilter,
  onKindFilterChange,
}: {
  kindCounts: Record<string, number>
  kindFilter: KindFilter
  onKindFilterChange: (value: KindFilter) => void
}) {
  const featured = SIDEBAR_KINDS.filter(({ kind }) => (kindCounts[kind] ?? 0) > 0).slice(0, 5)
  const items =
    featured.length > 0
      ? featured
      : SIDEBAR_KINDS.slice(0, 5)

  return (
    <div className="mobile-categories">
      <div className="mobile-categories-head">
        <span>Categories</span>
        <button
          type="button"
          className="text-link"
          onClick={() => onKindFilterChange('all')}
        >
          View all
        </button>
      </div>
      <div className="mobile-category-row">
        {items.map(({ kind, shortLabel, emoji }) => (
          <button
            key={kind}
            type="button"
            className={`mobile-category-chip${kindFilter === kind ? ' active' : ''}`}
            onClick={() => onKindFilterChange(kindFilter === kind ? 'all' : kind)}
          >
            <span className="chip-icon">{emoji}</span>
            <span className="chip-label">{shortLabel}</span>
            <span className="chip-count">{kindCounts[kind] ?? 0}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function MobileBottomNav({
  activeView,
  onViewChange,
}: {
  activeView: NavView
  onViewChange: (view: NavView) => void
}) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <button
        type="button"
        className={`mobile-nav-item${activeView === 'vault' ? ' active' : ''}`}
        onClick={() => onViewChange('vault')}
      >
        <VaultIcon className="mobile-nav-icon" />
        <span>Vault</span>
      </button>
      <button
        type="button"
        className={`mobile-nav-item${activeView === 'recent' ? ' active' : ''}`}
        onClick={() => onViewChange('recent')}
      >
        <ClockIcon className="mobile-nav-icon" />
        <span>Recent</span>
      </button>
      <button
        type="button"
        className={`mobile-nav-item${activeView === 'settings' ? ' active' : ''}`}
        onClick={() => onViewChange('settings')}
      >
        <SettingsIcon className="mobile-nav-icon" />
        <span>Settings</span>
      </button>
    </nav>
  )
}

export function sortRecentEntries(entries: VaultEntryRecord[]): VaultEntryRecord[] {
  return [...entries].sort((a, b) => b.createdAt - a.createdAt)
}
