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

export function useFolderDrop(files: FileEntry[], folder: FileEntry, t: Translate) {
  const reason = invalidFolder(files, folder, t)
  return { reason, dropId: reason ? undefined : 'folder:' + folder.key }
}
