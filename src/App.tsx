import { UnlockScreen } from './components/UnlockScreen'
import { VaultHome } from './components/VaultHome'
import { useVault } from './hooks/useVault'
import './styles.css'

function App() {
  const vault = useVault()

  if (vault.status === 'loading') {
    return (
      <main className="screen unlock-screen">
        <p className="muted">Loading vault…</p>
      </main>
    )
  }

  if (vault.status === 'needs-setup' || vault.status === 'locked') {
    return (
      <UnlockScreen
        mode={vault.status}
        busy={vault.busy}
        error={vault.error}
        hasVault={vault.hasVault}
        onSetup={vault.setup}
        onUnlock={vault.unlock}
        onExport={vault.exportBackup}
        onImport={vault.importBackup}
      />
    )
  }

  return (
    <VaultHome
      entries={vault.entries}
      allEntries={vault.allEntries}
      entryCount={vault.entryCount}
      search={vault.search}
      onSearchChange={vault.setSearch}
      kindFilter={vault.kindFilter}
      onKindFilterChange={vault.setKindFilter}
      busy={vault.busy}
      error={vault.error}
      onAdd={vault.addSecret}
      onDelete={vault.removeEntry}
      onReveal={vault.revealPayload}
      onLock={vault.lock}
      onExport={vault.exportBackup}
      onImport={vault.importBackup}
    />
  )
}

export default App
