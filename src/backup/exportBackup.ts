import {
  BACKUP_MIME,
  defaultBackupFileName,
  type VaultBackupFile,
} from './backupFormat'

export type ExportDestination = 'save' | 'download' | 'share'

export type ExportCapabilities = {
  savePicker: boolean
  share: boolean
}

export function getExportCapabilities(): ExportCapabilities {
  return {
    savePicker: typeof window.showSaveFilePicker === 'function',
    share:
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function',
  }
}

function backupToFile(backup: VaultBackupFile, fileName: string): File {
  const json = JSON.stringify(backup, null, 2)
  return new File([json], fileName, { type: BACKUP_MIME })
}

async function saveWithPicker(
  backup: VaultBackupFile,
  fileName: string,
): Promise<void> {
  const picker = window.showSaveFilePicker
  if (!picker) {
    throw new Error('Save file picker is not available in this browser.')
  }
  const handle = await picker({
    suggestedName: fileName,
    types: [
      {
        description: 'PasswordProtect encrypted vault',
        accept: { [BACKUP_MIME]: ['.json', '.ppvault.json'] },
      },
    ],
  })
  const writable = await handle.createWritable()
  await writable.write(JSON.stringify(backup, null, 2))
  await writable.close()
}

function downloadBackup(backup: VaultBackupFile, fileName: string): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: BACKUP_MIME,
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  URL.revokeObjectURL(url)
}

async function shareBackup(
  backup: VaultBackupFile,
  fileName: string,
): Promise<void> {
  const file = backupToFile(backup, fileName)
  if (!navigator.canShare?.({ files: [file] })) {
    throw new Error('Sharing files is not supported in this browser.')
  }
  await navigator.share({
    files: [file],
    title: 'PasswordProtect encrypted backup',
    text: 'Encrypted vault backup — still protected by your master password.',
  })
}

/**
 * Deliver an already-encrypted backup to the user-chosen destination.
 * Never decrypts vault contents.
 */
export async function deliverBackup(
  backup: VaultBackupFile,
  destination: ExportDestination,
): Promise<{ method: ExportDestination; fileName: string }> {
  const fileName = defaultBackupFileName()

  if (destination === 'save') {
    if (!getExportCapabilities().savePicker) {
      downloadBackup(backup, fileName)
      return { method: 'download', fileName }
    }
    try {
      await saveWithPicker(backup, fileName)
      return { method: 'save', fileName }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err
      }
      // Fall back to download if the picker fails (permissions, etc.)
      downloadBackup(backup, fileName)
      return { method: 'download', fileName }
    }
  }

  if (destination === 'share') {
    await shareBackup(backup, fileName)
    return { method: 'share', fileName }
  }

  downloadBackup(backup, fileName)
  return { method: 'download', fileName }
}
