import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { transferDestinations } from '../utils/batch-destinations'
import type { Account } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { explorerApi } from '../api/explorer-api'
import { useFileBatch } from '../hooks/use-file-batch'
import type { FileEntry } from '../utils/file-entry'

import type { BatchRequest } from '../types'
export interface BatchActionProps {
  request: BatchRequest
  accounts: Account[]
  close: () => void
  refresh: () => Promise<void>
  t: Translate
}
export function useBatchAction({ request, accounts, close, refresh, t }: BatchActionProps) {
  const batch = useFileBatch<FileEntry>()
  const { files, action } = request
  const destinations = action === 'trash' ? [] : transferDestinations(files, accounts, action)
  const [destination, setDestination] = useState(destinations[0]?.id ?? '')
  const [folderId, setFolderId] = useState<string>()
  const pendingMoves = useRef(new Map<string, string>())
  const queryClient = useQueryClient()
  const started = Object.keys(batch.rows).length > 0
  const finished = started && files.every((file) => batch.rows[file.key]?.status === 'done')
  async function execute(file: FileEntry) {
    if (action === 'trash') {
      await explorerApi.trash(file.accountId!, file.id)
      return
    }
    const retryId = pendingMoves.current.get(file.key)
    if (retryId) {
      await explorerApi.retryMove(retryId)
      pendingMoves.current.delete(file.key)
      return
    }
    const result = await explorerApi.transfer({
      sourceAccountId: file.accountId!,
      sourceFileId: file.id,
      destinationAccountId: destination,
      destinationFolderId: folderId ?? null,
      mode: action === 'copy' ? 'COPY' : 'MOVE',
    })
    if (result.retryId) {
      pendingMoves.current.set(file.key, result.retryId)
      throw new Error(t('partialMove'))
    }
  }
  function run() {
    void batch.run(files, execute, async () => {
      await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ['pending-moves'] })])
    })
  }
  return {
    batch,
    files,
    action,
    started,
    finished,
    destinations,
    destination,
    run,
    changeDestination: (id: string) => {
      setDestination(id)
      setFolderId(undefined)
    },
    setFolderId,
    changeOpen: (open: boolean) => {
      if (!open && !batch.running) close()
    },
  }
}
