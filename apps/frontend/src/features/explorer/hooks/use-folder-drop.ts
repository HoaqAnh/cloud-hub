import { useState, type DragEvent } from 'react'
import type { Translate } from '@cloudhub/i18n'
import type { FileEntry } from '../utils/file-entry'
function invalidFolder(files: FileEntry[], folder: FileEntry, t: Translate) {
  if (folder.item.shortcut || !folder.capabilities?.move) return t('folderMoveUnavailable')
  if (files.some((file) => file.accountId !== folder.accountId)) return t('folderMoveAccount')
  const parent = folder.item.parentId
  const path = parent != null ? parent + '/' + folder.name : null
  if (
    files.some(
      (file) =>
        file.item.parentId === folder.id ||
        (folder.provider === 'DROPBOX' &&
          path?.toLowerCase() === file.item.parentId?.toLowerCase()),
    )
  )
    return t('alreadyInFolder')
  return ''
}

export function useFolderDrop(
  files: FileEntry[],
  folder: FileEntry,
  t: Translate,
  onMove: () => void,
) {
  const [hover, setHover] = useState(false)
  const reason = invalidFolder(files, folder, t)
  const internal = (event: DragEvent) =>
    event.dataTransfer.types.includes('application/x-cloudhub-files')
  return {
    reason,
    active: hover && !reason,
    handlers: {
      onDragOver(event: DragEvent) {
        if (!internal(event)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = reason ? 'none' : 'move'
        setHover(true)
      },
      onDragLeave(event: DragEvent) {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHover(false)
      },
      onDrop(event: DragEvent) {
        if (!internal(event)) return
        event.preventDefault()
        setHover(false)
        if (!reason) onMove()
      },
    },
  }
}
