import type { FileItem } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { File, FileImage, FileText, Folder, Link2 } from 'lucide-react'
import { formatSize } from '@/shared/utils/format'
import type { useExplorer } from '../hooks/use-explorer'

function fileIcon(file: FileItem) {
  if (file.shortcut) return Link2
  if (file.type === 'FOLDER') return Folder
  if (file.iconKind === 'image' || file.mimeType?.startsWith('image/')) return FileImage
  if (file.iconKind === 'pdf' || file.mimeType === 'application/pdf' || file.nativeDoc)
    return FileText
  return File
}

export function fileEntry(file: FileItem, state: ReturnType<typeof useExplorer>, t: Translate) {
  const accountId = file.accountId ?? state.activeAccountId
  const account = state.accounts.find((account) => account.id === accountId)
  const capabilities = account?.capabilities
  const isFolder = file.type === 'FOLDER'
  const size = formatSize(file.size)
  return {
    key: accountId + ':' + file.id,
    item: file,
    id: file.id,
    name: file.name,
    provider: account?.provider,
    accountId,
    hasThumbnail: file.hasThumbnail ?? Boolean(file.thumbnailUrl),
    Icon: fileIcon(file),
    isFolder,
    displayName: file.nativeDoc ? file.name + ' · ' + t('googleDoc') : file.name,
    detail: isFolder ? t('folders') : size,
    size,
    updated: file.modifiedAt ? new Date(file.modifiedAt).toLocaleDateString() : '—',
    open: () => state.navigateFolder(file),
    download: () => state.downloadFile(file),
    copy: () => state.openTransfer(file, 'COPY'),
    move: () => state.openTransfer(file, 'MOVE'),
    rename: () => state.confirmRename(file),
    trash: () => state.confirmTrash(file),
    isFile: !isFolder && !file.shortcut,
    capabilities,
  }
}

export type FileEntry = ReturnType<typeof fileEntry>
