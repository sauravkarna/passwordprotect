import { useEffect, useRef } from 'react'

const ACTIVITY_EVENTS: (keyof WindowEventMap)[] = [
  'pointerdown',
  'keydown',
  'mousemove',
  'touchstart',
  'scroll',
  'wheel',
]

/**
 * Calls onIdle after `timeoutMs` with no user activity, or when the tab stays
 * hidden for the same duration.
 */
export function useIdleLock(
  enabled: boolean,
  timeoutMs: number,
  onIdle: () => void,
) {
  const onIdleRef = useRef(onIdle)
  onIdleRef.current = onIdle

  useEffect(() => {
    if (!enabled) return

    let timer: number | null = null
    let hiddenAt: number | null = null

    const arm = () => {
      if (timer != null) window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        onIdleRef.current()
      }, timeoutMs)
    }

    const onActivity = () => {
      arm()
    }

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now()
        return
      }
      if (hiddenAt != null && Date.now() - hiddenAt >= timeoutMs) {
        onIdleRef.current()
        return
      }
      hiddenAt = null
      arm()
    }

    arm()
    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, onActivity, { passive: true })
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      if (timer != null) window.clearTimeout(timer)
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, onActivity)
      }
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [enabled, timeoutMs])
}
