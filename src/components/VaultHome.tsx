import { useEffect, useMemo, useState } from 'react'
import type { VaultEntryRecord } from '../db/vaultDb'
import type { KindFilter } from '../hooks/useVault'
import {
  payloadToCopyText,
  type FilePayload,
  type SecretPayload,
} from '../types/secrets'
import { base64ToBytes } from '../crypto/vaultCrypto'
import { toUserSafeError } from '../crypto/errors'
import { copyTextSecure } from '../security/clipboard'
import type { ExportDestination } from '../backup/exportBackup'
import { BackupPanel } from './BackupPanel'
import { InstallAppButton } from './InstallAppButton'
import { AddItemSheet } from './vault/AddItemSheet'
import { EntryDetail, EntryDetailPlaceholder } from './vault/EntryDetail'
import { VaultEntryCards, VaultEntryList } from './vault/VaultEntryList'
import { VaultStats } from './vault/VaultStats'
import { countByKind, getKindShortLabel, type NavView } from './vault/categories'
import {
  MobileBottomNav,
  MobileCategoryRow,
  sortRecentEntries,
  VaultSidebar,
} from './vault/VaultSidebar'
import { LockIcon, MenuIcon, PlusIcon, SearchIcon, ShieldIcon } from './vault/Icons'
import type { SecretKind, SecretPayloadMap } from '../types/secrets'

type VaultHomeProps = {
  entries: VaultEntryRecord[]
  allEntries: VaultEntryRecord[]
  entryCount: number
  search: string
  onSearchChange: (value: string) => void
  kindFilter: KindFilter
  onKindFilterChange: (value: KindFilter) => void
  busy: boolean
  error: string | null
  onAdd: <K extends SecretKind>(
    kind: K,
    payload: SecretPayloadMap[K],
  ) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onReveal: (entry: VaultEntryRecord) => Promise<SecretPayload>
  onLock: () => void
  onExport: (destination: ExportDestination) => Promise<void>
  onImport: (file: File, masterPassword: string) => Promise<void>
}

export function VaultHome({
  entries,
  allEntries,
  entryCount,
  search,
  onSearchChange,
  kindFilter,
  onKindFilterChange,
  busy,
  error,
  onAdd,
  onDelete,
  onReveal,
  onLock,
  onExport,
  onImport,
}: VaultHomeProps) {
  const [activeView, setActiveView] = useState<NavView>('vault')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [payloads, setPayloads] = useState<Record<string, SecretPayload>>({})
  const [detailLoading, setDetailLoading] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  const kindCounts = useMemo(() => countByKind(allEntries), [allEntries])

  const listEntries = useMemo(() => {
    if (activeView === 'recent') {
      return sortRecentEntries(entries).slice(0, 20)
    }
    return entries
  }, [activeView, entries])

  const selectedEntry =
    allEntries.find((entry) => entry.id === selectedId) ??
    listEntries.find((entry) => entry.id === selectedId) ??
    null

  const selectedPayload = selectedId ? payloads[selectedId] ?? null : null
  const displayError = localError || error

  useEffect(() => {
    if (!selectedId || payloads[selectedId]) return
    let cancelled = false
    ;(async () => {
      const entry = allEntries.find((item) => item.id === selectedId)
      if (!entry) return
      setDetailLoading(true)
      try {
        const payload = await onReveal(entry)
        if (!cancelled) {
          setPayloads((prev) => ({ ...prev, [entry.id]: payload }))
        }
      } catch (err) {
        if (!cancelled) {
          setLocalError(toUserSafeError(err, 'Could not decrypt this item.'))
        }
      } finally {
        if (!cancelled) setDetailLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [selectedId, allEntries, onReveal, payloads])

  async function ensurePayload(entry: VaultEntryRecord) {
    if (payloads[entry.id]) return payloads[entry.id]
    const payload = await onReveal(entry)
    setPayloads((prev) => ({ ...prev, [entry.id]: payload }))
    return payload
  }

  function handleSelect(entry: VaultEntryRecord) {
    setSelectedId(entry.id)
    setMobileDetailOpen(true)
    setLocalError(null)
  }

  async function handleCopyEntry(entry: VaultEntryRecord) {
    setLocalError(null)
    try {
      const payload = await ensurePayload(entry)
      await copyTextSecure(payloadToCopyText(entry.kind, payload))
      setCopiedId(entry.id)
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch (err) {
      setLocalError(toUserSafeError(err, 'Could not copy this item.'))
    }
  }

  async function handleCopyText(text: string) {
    if (!text || text === '—') return
    await copyTextSecure(text)
    if (selectedId) {
      setCopiedId(selectedId)
      window.setTimeout(() => setCopiedId(null), 1500)
    }
  }

  async function handleCopyPrimary() {
    if (!selectedEntry) return
    await handleCopyEntry(selectedEntry)
  }

  async function handleDownload() {
    if (!selectedEntry) return
    setLocalError(null)
    try {
      const payload = (await ensurePayload(selectedEntry)) as FilePayload
      const bytes = base64ToBytes(payload.dataBase64)
      const blob = new Blob(
        [
          bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength,
          ) as ArrayBuffer,
        ],
        { type: payload.mimeType || 'application/octet-stream' },
      )
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = payload.fileName
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setLocalError(toUserSafeError(err, 'Could not decrypt this file.'))
    }
  }

  async function handleDelete() {
    if (!selectedEntry) return
    if (!window.confirm('Delete this secret?')) return
    const id = selectedEntry.id
    setPayloads((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    setSelectedId(null)
    setMobileDetailOpen(false)
    await onDelete(id)
  }

  function getPageTitle() {
    if (activeView === 'settings') return 'Settings'
    if (activeView === 'recent') return 'Recent'
    if (kindFilter !== 'all') return getKindShortLabel(kindFilter)
    return 'All Items'
  }

  const emptyMessage =
    search.trim() || kindFilter !== 'all'
      ? 'No matches for that search or filter.'
      : 'No secrets yet. Tap Add to create your first item.'

  return (
    <div className={`app-shell${sidebarOpen ? ' sidebar-open' : ''}`}>
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-scrim"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <VaultSidebar
        entryCount={entryCount}
        kindCounts={kindCounts}
        kindFilter={kindFilter}
        activeView={activeView}
        onViewChange={setActiveView}
        onKindFilterChange={onKindFilterChange}
        onLock={onLock}
        onBackupClick={() => {
          setActiveView('settings')
          setSidebarOpen(false)
        }}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="app-main">
        <header className="top-header">
          <div className="top-header-left">
            <button
              type="button"
              className="icon-btn mobile-only"
              aria-label="Open menu"
              onClick={() => setSidebarOpen(true)}
            >
              <MenuIcon className="icon-btn-svg" />
            </button>
            <div className="mobile-brand mobile-only">
              <ShieldIcon className="brand-icon" />
              <span>Password Protect</span>
            </div>
          </div>

          <label className="search-bar">
            <SearchIcon className="search-icon" />
            <span className="sr-only">Search secrets</span>
            <input
              type="search"
              placeholder="Search websites, usernames, notes…"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </label>

          <div className="top-header-actions">
            <button type="button" className="btn primary add-btn desktop-only" onClick={() => setAddOpen(true)}>
              <PlusIcon className="btn-icon" />
              Add New Item
            </button>
            <button type="button" className="icon-btn desktop-only" aria-label="Lock vault" onClick={onLock}>
              <LockIcon className="icon-btn-svg" />
            </button>
            <button type="button" className="icon-btn mobile-only" aria-label="Lock vault" onClick={onLock}>
              <LockIcon className="icon-btn-svg" />
            </button>
          </div>
        </header>

        {displayError && (
          <p className="error app-error" role="alert">
            {displayError}
          </p>
        )}

        <div className={`app-content${mobileDetailOpen ? ' show-mobile-detail' : ''}`}>
          <div className="content-primary">
            {activeView === 'settings' ? (
              <section className="content-panel settings-panel">
                <div className="content-head">
                  <div>
                    <h1>Settings</h1>
                    <p className="muted small">Backup, import, and vault security</p>
                  </div>
                </div>
                <BackupPanel
                  mode="unlocked"
                  busy={busy}
                  hasVault
                  onExport={onExport}
                  onImport={onImport}
                />
                <div className="settings-card">
                  <h2>Install app</h2>
                  <p className="muted small">
                    Install Password Protect as a desktop or mobile app for offline use.
                  </p>
                  <InstallAppButton variant="primary" />
                </div>
                <div className="settings-card">
                  <h2>Security</h2>
                  <p className="muted small">
                    Your vault auto-locks after 5 minutes of inactivity or when this tab stays hidden.
                  </p>
                  <button type="button" className="btn danger" onClick={onLock}>
                    Lock vault now
                  </button>
                </div>
              </section>
            ) : (
              <>
                <div className="content-head">
                  <div>
                    <h1>{getPageTitle()}</h1>
                    <p className="muted small">
                      {listEntries.length} item{listEntries.length === 1 ? '' : 's'}
                      {activeView === 'vault' ? ` · ${entryCount} total in vault` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn primary add-btn mobile-inline desktop-only"
                    onClick={() => setAddOpen(true)}
                  >
                    <PlusIcon className="btn-icon" />
                    Add
                  </button>
                </div>

                {activeView === 'vault' && <VaultStats allEntries={allEntries} />}

                {activeView === 'vault' && (
                  <MobileCategoryRow
                    kindCounts={kindCounts}
                    kindFilter={kindFilter}
                    onKindFilterChange={onKindFilterChange}
                  />
                )}

                <section className="content-panel list-panel">
                  <div className="desktop-only">
                    <VaultEntryList
                      entries={listEntries}
                      selectedId={selectedId}
                      copiedId={copiedId}
                      emptyMessage={emptyMessage}
                      onSelect={handleSelect}
                      onCopy={handleCopyEntry}
                    />
                  </div>
                  <div className="mobile-only">
                    <VaultEntryCards
                      entries={listEntries}
                      selectedId={selectedId}
                      emptyMessage={emptyMessage}
                      onSelect={handleSelect}
                    />
                  </div>
                </section>
              </>
            )}
          </div>

          <div className="content-detail desktop-only">
            {selectedEntry ? (
              <EntryDetail
                entry={selectedEntry}
                payload={selectedPayload}
                loading={detailLoading}
                copied={copiedId === selectedEntry.id}
                onLoad={async () => {
                  if (!selectedEntry) return
                  await ensurePayload(selectedEntry)
                }}
                onCopy={handleCopyText}
                onCopyPrimary={handleCopyPrimary}
                onDownload={handleDownload}
                onDelete={handleDelete}
                busy={busy}
              />
            ) : (
              <EntryDetailPlaceholder />
            )}
          </div>

          {mobileDetailOpen && selectedEntry && (
            <div className="detail-overlay">
              <EntryDetail
                entry={selectedEntry}
                payload={selectedPayload}
                loading={detailLoading}
                copied={copiedId === selectedEntry.id}
                showBack
                onBack={() => setMobileDetailOpen(false)}
                onLoad={async () => {
                  if (!selectedEntry) return
                  await ensurePayload(selectedEntry)
                }}
                onCopy={handleCopyText}
                onCopyPrimary={handleCopyPrimary}
                onDownload={handleDownload}
                onDelete={handleDelete}
                busy={busy}
              />
            </div>
          )}
        </div>
      </div>

      {activeView !== 'settings' && !addOpen && (
        <button
          type="button"
          className="fab mobile-only"
          aria-label="Add new item"
          onClick={() => setAddOpen(true)}
        >
          <PlusIcon className="fab-icon" />
        </button>
      )}

      <MobileBottomNav activeView={activeView} onViewChange={(view) => {
        setActiveView(view)
        setMobileDetailOpen(false)
      }} />

      <AddItemSheet
        open={addOpen}
        busy={busy}
        onClose={() => setAddOpen(false)}
        onSave={onAdd}
      />
    </div>
  )
}
