import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  Account,
  Breadcrumb,
  FileItem,
  SearchGroup,
  TransferTarget,
} from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { providerLabel } from '../../../shared/lib/format'
import { explorerApi, type PendingMove } from '../api/explorer-api'

const selectedAccountStorageKey = 'cloudhub:selected-account'

export function useExplorer(accounts: Account[], t: Translate) {
  const [selectedAccountId, setSelectedAccountId] = useState(
    () => window.localStorage.getItem(selectedAccountStorageKey),
  )
  const [folderId, setFolderId] = useState<string>()
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>(() => [{ name: t('myDrive') }])
  const [files, setFiles] = useState<FileItem[]>([])
  const [nextPageToken, setNextPageToken] = useState('')
  const [view, setView] = useState<'grid' | 'list'>('list')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [fileType, setFileType] = useState('all')
  const [sort, setSort] = useState('name')
  const [providerFilter, setProviderFilter] = useState('all')
  const [searchGroups, setSearchGroups] = useState<SearchGroup[]>([])
  const [transferTarget, setTransferTarget] = useState<TransferTarget | null>(null)
  const [transferDestinationAccount, setTransferDestinationAccount] = useState('')
  const [transferring, setTransferring] = useState(false)
  const [partialMove, setPartialMove] = useState<{ retryId: string; fileName: string } | null>(null)
  const [transferError, setTransferError] = useState('')
  const requestId = useRef(0)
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

  const activeAccountId = useMemo(() => {
    if (selectedAccountId && accounts.some((account) => account.id === selectedAccountId)) {
      return selectedAccountId
    }
    return accounts[0]?.id ?? null
  }, [accounts, selectedAccountId])

  const selectedAccount = accounts.find((account) => account.id === activeAccountId) ?? null
  const selectedCapabilities = selectedAccount?.capabilities

  useEffect(() => {
    if (!activeAccountId) return
    window.localStorage.setItem(selectedAccountStorageKey, activeAccountId)
  }, [activeAccountId])

  const loadFiles = useCallback(async (
    accountId: string,
    parentId: string | undefined,
    pageToken = '',
    append = false,
  ) => {
    const currentRequestId = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const value = await explorerApi.listFiles(accountId, parentId, pageToken, fileType, sort)
      if (currentRequestId !== requestId.current) return
      setFiles((current) => append ? [...current, ...value.items] : value.items)
      setNextPageToken(value.nextPageToken)
    } catch (reason) {
      if (currentRequestId === requestId.current) {
        setError(reason instanceof Error ? reason.message : 'Could not load files')
      }
    } finally {
      if (currentRequestId === requestId.current) setLoading(false)
    }
  }, [fileType, sort])

  const runSearch = useCallback(async () => {
    const query = searchQuery.trim()
    if (!query) {
      setSearchGroups([])
      setNextPageToken('')
      if (activeAccountId) await loadFiles(activeAccountId, folderId)
      return
    }

    const currentRequestId = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const value = await explorerApi.search(query, fileType, sort, providerFilter)
      if (currentRequestId !== requestId.current) return
      setSearchGroups(value.groups)
      setFiles(value.groups.flatMap((group) =>
        group.items.map((item) => ({ ...item, accountId: group.accountId })),
      ))
      setNextPageToken('')
    } catch (reason) {
      if (currentRequestId === requestId.current) {
        setError(reason instanceof Error ? reason.message : 'Search failed')
      }
    } finally {
      if (currentRequestId === requestId.current) setLoading(false)
    }
  }, [activeAccountId, fileType, folderId, loadFiles, providerFilter, searchQuery, sort])

  useEffect(() => {
    if (!activeAccountId) return

    const timeout = window.setTimeout(() => {
      if (searchQuery.trim()) void runSearch()
      else void loadFiles(activeAccountId, folderId)
    }, searchQuery.trim() ? 250 : 0)
    return () => window.clearTimeout(timeout)
  }, [activeAccountId, fileType, folderId, loadFiles, providerFilter, runSearch, searchQuery, sort])

  function selectAccount(accountId: string) {
    const account = accounts.find((item) => item.id === accountId)
    setSelectedAccountId(accountId)
    setFolderId(undefined)
    setBreadcrumbs([{ name: account ? `${providerLabel(account.provider)} ${t('root')}` : t('myDrive') }])
    setSearchQuery('')
    setSearchGroups([])
  }

  function navigateFolder(file: FileItem) {
    if (!activeAccountId) return
    if (file.shortcut) {
      void resolveShortcut(file)
      return
    }
    if (file.type !== 'FOLDER') {
      previewFile(file)
      return
    }
    setBreadcrumbs((current) => [...current, { id: file.id, name: file.name }])
    setFolderId(file.id)
  }

  async function resolveShortcut(file: FileItem) {
    if (!activeAccountId || !file.shortcutTargetId) return
    setLoading(true)
    setError('')
    try {
      const target = await explorerApi.getFile(activeAccountId, file.shortcutTargetId)
      if (target.type === 'FOLDER') {
        setBreadcrumbs((current) => [...current, { id: target.id, name: target.name }])
        setFolderId(target.id)
      } else {
        previewFile(target)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not resolve shortcut')
    } finally {
      setLoading(false)
    }
  }

  function navigateBreadcrumb(index: number) {
    const target = breadcrumbs[index]
    if (!target) return
    setBreadcrumbs((current) => current.slice(0, index + 1))
    setFolderId(target.id)
  }

  async function openFile(file: FileItem, inline: boolean) {
    const accountId = file.accountId ?? activeAccountId
    if (!accountId) return
    setError('')
    const tab = window.open('about:blank', '_blank')
    if (!tab) {
      setError(t('filePopupBlocked'))
      return
    }
    tab.opener = null
    try {
      const { url } = await explorerApi.startFileStream(accountId, file.id, inline)
      tab.location.replace(url)
    } catch (reason) {
      tab.close()
      setError(reason instanceof Error ? reason.message : t('fileOpenFailed'))
    }
  }

  function downloadFile(file: FileItem) {
    void openFile(file, false)
  }

  function previewFile(file: FileItem) {
    void openFile(file, file.previewable)
  }

  async function createFolder(name: string) {
    if (!activeAccountId || !name.trim()) return
    setError('')
    try {
      await explorerApi.createFolder(activeAccountId, name.trim(), folderId)
      await loadFiles(activeAccountId, folderId)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create folder')
    }
  }

  async function renameFile(file: FileItem, name: string) {
    const accountId = file.accountId ?? activeAccountId
    if (!accountId || !name.trim() || name.trim() === file.name) return
    setError('')
    try {
      await explorerApi.rename(accountId, file.id, name.trim())
      await loadFiles(activeAccountId ?? accountId, folderId)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not rename item')
    }
  }

  async function trashFile(file: FileItem) {
    const accountId = file.accountId ?? activeAccountId
    if (!accountId) return
    setError('')
    try {
      await explorerApi.trash(accountId, file.id)
      await loadFiles(activeAccountId ?? accountId, folderId)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not move item to trash')
    }
  }

  function openTransfer(file: FileItem, mode: 'COPY' | 'MOVE') {
    const sourceAccountId = file.accountId ?? activeAccountId
    if (!sourceAccountId) return
    const destination = accounts.find((account) =>
      account.id !== sourceAccountId && account.capabilities?.upload !== false,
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
      await loadFiles(activeAccountId ?? transferTarget.sourceAccountId, folderId)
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

  async function uploadFile(file: File | undefined) {
    if (!file || !activeAccountId) return
    setUploading(true)
    setUploadProgress(0)
    setError('')
    try {
      await explorerApi.upload(activeAccountId, folderId, file, setUploadProgress)
      await loadFiles(activeAccountId, folderId)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  function refresh() {
    if (accounts.length) void pendingMoves.refetch()
    refreshFiles()
  }

  function refreshFiles() {
    if (activeAccountId) {
      if (searchQuery.trim()) void runSearch()
      else void loadFiles(activeAccountId, folderId)
    }
  }

  function clearFilters() {
    requestId.current += 1
    setSearchQuery('')
    setFileType('all')
    setProviderFilter('all')
    setSearchGroups([])
  }

  function loadMore() {
    if (activeAccountId && nextPageToken && !searchQuery.trim()) {
      void loadFiles(activeAccountId, folderId, nextPageToken, true)
    }
  }

  function confirmCreateFolder() {
    const name = window.prompt(t('folderName'))
    if (name?.trim()) void createFolder(name)
  }

  function confirmRename(file: FileItem) {
    const name = window.prompt(t('newName'), file.name)
    if (name?.trim() && name.trim() !== file.name) void renameFile(file, name)
  }

  function confirmTrash(file: FileItem) {
    const accountId = file.accountId ?? activeAccountId
    const account = accounts.find((item) => item.id === accountId)
    const provider = account ? providerLabel(account.provider) : 'cloud'
    if (window.confirm(`${t('moveToTrashConfirm')} "${file.name}" ${provider} ${t('toProviderTrash')}`)) {
      void trashFile(file)
    }
  }

  return {
    accounts,
    selectedAccount,
    activeAccountId,
    selectedCapabilities,
    folderId,
    breadcrumbs,
    files: activeAccountId ? files : [],
    nextPageToken,
    view,
    setView,
    error,
    loading,
    uploading,
    uploadProgress,
    searchQuery,
    setSearchQuery,
    fileType,
    setFileType,
    sort,
    setSort,
    providerFilter,
    setProviderFilter,
    searchGroups,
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
    selectAccount,
    navigateFolder,
    navigateBreadcrumb,
    downloadFile,
    previewFile,
    refresh,
    clearFilters,
    loadMore,
    uploadFile,
    confirmCreateFolder,
    confirmRename,
    confirmTrash,
    openTransfer,
    transferFile,
  }
}
