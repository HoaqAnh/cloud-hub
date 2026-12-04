import type { FileItem } from '@cloudhub/contracts'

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
