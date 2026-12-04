import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Account, FileItem, TransferTarget } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { explorerApi } from '../api/explorer-api'
import type { PendingMove } from '../types'

export function useTransfers(
  accounts: Account[],
  activeAccountId: string | null,
  t: Translate,
  refreshFiles: () => Promise<void>,
) {
  const [transferTarget, setTransferTarget] = useState<TransferTarget | null>(null)
  const [transferDestinationAccount, setTransferDestinationAccount] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [partialMove, setPartialMove] = useState<{ retryId: string; fileName: string } | null>(null)
  const [transferError, setTransferError] = useState('')
  const queryClient = useQueryClient()
  const pendingMovesKey = ['pending-moves', accounts.map((account) => account.id).sort()]
  const pendingMoves = useQuery({
    queryKey: pendingMovesKey,
    queryFn: explorerApi.listPendingMoves,
    enabled: accounts.length > 0,
  })
  const pendingMoveRetry = useMutation({
    mutationFn: finishPendingMove,
    onSuccess: refreshFiles,
  })

  function openTransfer(file: FileItem, mode: 'COPY' | 'MOVE') {
    const sourceAccountId = file.accountId ?? activeAccountId
    if (!sourceAccountId) return
    const destination = accounts.find(
      (account) => account.id !== sourceAccountId && account.capabilities?.upload !== false,
    )
    setPartialMove(null)
    setTransferError('')
    setTransferTarget({ file, mode, sourceAccountId })
    setTransferDestinationAccount(destination?.id ?? '')
  }

  async function transferFile(destinationFolderId?: string) {
    if (!transferTarget || !transferDestinationAccount) return
    setTransferring(true)
    setTransferError('')
    try {
      if (partialMove) {
        await finishPendingMove(partialMove.retryId)
      } else {
        const result = await explorerApi.transfer({
          sourceAccountId: transferTarget.sourceAccountId,
          sourceFileId: transferTarget.file.id,
          destinationAccountId: transferDestinationAccount,
          destinationFolderId: destinationFolderId ?? null,
          mode: transferTarget.mode,
        })
        if (result.retryId) {
          setPartialMove({ retryId: result.retryId, fileName: result.copiedFile.name })
          void queryClient.invalidateQueries({ queryKey: pendingMovesKey })
          return
        }
      }
      setPartialMove(null)
      setTransferTarget(null)
      await refreshFiles()
    } catch (reason) {
      setTransferError(reason instanceof Error ? reason.message : t('error'))
    } finally {
      setTransferring(false)
    }
  }

  async function finishPendingMove(retryId: string) {
    await explorerApi.retryMove(retryId)
    queryClient.setQueryData<PendingMove[]>(pendingMovesKey, (current) =>
      current?.filter((move) => move.retryId !== retryId),
    )
    void queryClient.invalidateQueries({ queryKey: pendingMovesKey })
  }

  return {
    transferTarget,
    setTransferTarget,
    transferDestinationAccount,
    setTransferDestinationAccount,
    transferring,
    partialMove,
    transferError,
    pendingMoves: pendingMoves.data ?? [],
    pendingMovesError: pendingMoves.isError,
    pendingMoveRetry,
    openTransfer,
    transferFile,
    refreshPending: () => {
      if (accounts.length) void pendingMoves.refetch()
    },
  }
}
