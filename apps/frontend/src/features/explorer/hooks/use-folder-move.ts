import { useState } from 'react'
import { explorerApi } from '../api/explorer-api'
import type { FileEntry } from '../utils/file-entry'
import { useFileBatch } from './use-file-batch'

export function useFolderMove(refresh: () => Promise<void>) {
  const batch = useFileBatch<FileEntry>()
  const [files, setFiles] = useState<FileEntry[]>([])
  function move(group: FileEntry[], folder: FileEntry) {
    if (batch.running) return
    setFiles(group)
    void batch.run(
      group,
      (file) => explorerApi.moveToFolder(file.accountId!, file.id, folder.id).then(() => undefined),
      refresh,
      false,
    )
  }
  return { move, files, rows: batch.rows, running: batch.running, close: () => setFiles([]) }
}
