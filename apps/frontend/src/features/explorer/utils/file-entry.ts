import type { FileItem } from '@cloudhub/contracts'
import type { ParseKeys, TFunction } from 'i18next'
import { ArrowRightLeft, Copy, Download, Eye, FolderOpen, Pencil, Trash2, type LucideIcon, File, FileImage, FileText, Folder, Link2 } from 'lucide-react'
import { formatSize } from '@/shared/utils/format'
import type { useExplorer } from '../hooks/use-explorer'

function fileIcon(file: FileItem) {
  if (file.shortcut) return Link2
  if (file.type === 'FOLDER') return Folder
  if (file.iconKind === 'image' || file.mimeType?.startsWith('image/')) return FileImage
  if (file.iconKind === 'pdf' || file.mimeType === 'application/pdf' || file.nativeDoc) return FileText
  return File
}

interface FileAction {
  label: ParseKeys
  icon: LucideIcon
  run: () => void
  disabled?: boolean
}

export function fileEntry(file: FileItem, state: ReturnType<typeof useExplorer>, t: TFunction) {
  const accountId = file.accountId ?? state.activeAccountId
  const capabilities = state.accounts.find((account) => account.id === accountId)?.capabilities
  const isFolder = file.type === 'FOLDER'
  const size = formatSize(file.size)
  const isFile = !isFolder && !file.shortcut
  const open = () => state.navigateFolder(file)
  const actions: FileAction[] = []
  if (isFile) {
    actions.push(
      { label: 'explorer.download', icon: Download, run: () => state.downloadFile(file) },
      { label: 'explorer.copy', icon: Copy, run: () => state.openTransfer(file, 'COPY'), disabled: capabilities?.download === false },
      { label: 'explorer.move', icon: ArrowRightLeft, run: () => state.openTransfer(file, 'MOVE'), disabled: capabilities?.download === false || capabilities?.trash === false },
    )
  }
  actions.push(
    { label: 'explorer.rename', icon: Pencil, run: () => state.confirmRename(file), disabled: capabilities?.rename === false },
    { label: 'explorer.trash', icon: Trash2, run: () => state.confirmTrash(file), disabled: capabilities?.trash === false },
  )
  const openAction: FileAction = { label: isFile ? 'explorer.preview' : 'explorer.open', icon: isFile ? Eye : FolderOpen, run: open }
  return {
    key: accountId + ':' + file.id,
    id: file.id,
    name: file.name,
    accountId,
    hasThumbnail: file.hasThumbnail ?? Boolean(file.thumbnailUrl),
    Icon: fileIcon(file),
    isFolder,
    displayName: file.nativeDoc ? file.name + ' · ' + t('explorer.googleDoc') : file.name,
    detail: isFolder ? t('explorer.folders') : size,
    size,
    updated: file.modifiedAt ? new Date(file.modifiedAt).toLocaleDateString() : '—',
    open,
    menuActions: [openAction, ...actions],
    actionsLabel: t('explorer.itemActions', { name: file.name }),
  }
}

export type FileEntry = ReturnType<typeof fileEntry>
