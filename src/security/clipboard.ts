const DEFAULT_CLEAR_MS = 30_000

let clearTimer: number | null = null
let pendingClearText: string | null = null

/**
 * Copies text to the clipboard, then clears it after a delay if it still matches.
 * Never logs the copied value.
 */
export async function copyTextSecure(
  text: string,
  clearAfterMs = DEFAULT_CLEAR_MS,
): Promise<void> {
  await navigator.clipboard.writeText(text)

  if (clearTimer != null) {
    window.clearTimeout(clearTimer)
  }
  pendingClearText = text

  clearTimer = window.setTimeout(() => {
    void clearClipboardIfMatches(text)
  }, clearAfterMs)
}

export function cancelClipboardClear(): void {
  if (clearTimer != null) {
    window.clearTimeout(clearTimer)
    clearTimer = null
  }
  pendingClearText = null
}

async function clearClipboardIfMatches(expected: string): Promise<void> {
  clearTimer = null
  if (pendingClearText !== expected) return
  pendingClearText = null

  try {
    const current = await navigator.clipboard.readText()
    if (current === expected) {
      await navigator.clipboard.writeText('')
    }
  } catch {
    // readText may be denied; best-effort overwrite without confirmation
    try {
      await navigator.clipboard.writeText('')
    } catch {
      // Clipboard unavailable — nothing else we can do
    }
  }
}
