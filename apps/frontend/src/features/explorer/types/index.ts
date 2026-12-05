import type { Translate } from '@cloudhub/i18n'
import type { Account, FileItem, TransferTarget } from '@cloudhub/contracts'

export interface FilePage {
  items: FileItem[]
  nextPageToken: string
}

export interface PendingMove {
  retryId: string
  sourceAccountId: string
  sourceFileId: string
  sourceFileName: string | null
}

export interface TransferDialogProps {
  target: TransferTarget | null
  accounts: Account[]
  destinationAccount: string
  transferring: boolean
  partialMove: { fileName: string } | null
  error: string
  t: Translate
  onOpenChange: (open: boolean) => void
  onDestinationAccountChange: (accountId: string) => void
  onTransfer: (folderId?: string) => void
}

export interface DestinationFolderProps {
  accountId: string
  mode: 'COPY' | 'MOVE'
  pending: boolean
  partialMove: { fileName: string } | null
  error: string
  onCancel: () => void
  onTransfer: (folderId?: string) => void
  t: Translate
}

import type { FileEntry } from '../utils/file-entry'
export interface BatchRequest {
  action: 'trash' | 'move' | 'copy'
  files: FileEntry[]
}
