import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari
    ('standalone' in navigator &&
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
  )
}

type InstallAppButtonProps = {
  className?: string
  variant?: 'primary' | 'secondary' | 'ghost'
}

export function InstallAppButton({
  className = '',
  variant = 'secondary',
}: InstallAppButtonProps) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(isStandalone)

  useEffect(() => {
    function onBeforeInstall(event: Event) {
      event.preventDefault()
      setDeferred(event as BeforeInstallPromptEvent)
    }

    function onInstalled() {
      setInstalled(true)
      setDeferred(null)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed) {
    return (
      <p className={`muted small ${className}`.trim()}>
        App is installed on this device.
      </p>
    )
  }

  if (!deferred) {
    return (
      <p className={`muted small ${className}`.trim()}>
        Install appears after a production build with a service worker. Run{' '}
        <code>npm run build</code> then <code>npm run preview</code>, open that
        URL in Chrome, then use this button or Chrome’s Install menu.
      </p>
    )
  }

  return (
    <button
      type="button"
      className={`btn ${variant} ${className}`.trim()}
      onClick={async () => {
        await deferred.prompt()
        const choice = await deferred.userChoice
        if (choice.outcome === 'accepted') {
          setInstalled(true)
        }
        setDeferred(null)
      }}
    >
      Install app
    </button>
  )
}
