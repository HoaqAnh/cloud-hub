import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react'
import { useCombinedFiles } from './use-combined-files'

import type { Account } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { providerLabel } from '@/shared/utils/format'
import { fileEntry } from '../utils/file-entry'

import type { BatchRequest } from '../types'
import { useUploadDrop } from './use-upload-drop'
import { useFolderMove } from './use-folder-move'
import { useExplorer } from './use-explorer'

export function useExplorerContent(accounts: Account[], t: Translate) {
  const state = useExplorer(accounts, t)
  const fileInput = useRef<HTMLInputElement>(null)
  const accountChoices = accounts.map((account) => ({
    ...account,
    select: () => openDrive(account.id),
    providerLabel: providerLabel(account.provider),
  }))
  const searching = Boolean(state.searchQuery.trim())
  const [driveScope, setDriveScope] = useState<string | null>(null)
  const overview = driveScope !== null && !searching && accounts.length > 0
  const [batch, setBatch] = useState<BatchRequest | null>(null)
  const folderMove = useFolderMove(state.refreshFiles)
  const uploadReason =
    overview || searching || !state.activeAccountId
      ? t('openUploadFolder')
      : state.selectedCapabilities?.upload === false
        ? t('uploadUnavailable')
        : state.uploading
          ? t('uploading')
          : ''
  const drop = useUploadDrop(uploadReason, state.uploadFiles)
  const combined = overview && driveScope === 'all'
  const catalog = useCombinedFiles(accounts, combined, state.fileType, state.sort)
  const files = combined ? catalog.files : state.files
  const loading = combined ? catalog.query.isFetching : state.loading
  const nextPageToken = combined ? catalog.query.hasNextPage : state.nextPageToken
  const { fetchNextPage } = catalog.query
  const { loadMore: loadFolderPage } = state
  const loadMore = useCallback(() => {
    if (combined) void fetchNextPage({ cancelRefetch: false })
    else loadFolderPage()
  }, [combined, fetchNextPage, loadFolderPage])
  const sentinel = useRef<HTMLDivElement>(null)
  const error = combined ? state.actionError || catalog.query.error?.message : state.error
  useEffect(() => {
    const node = sentinel.current
    if (!node || !nextPageToken || loading || error || typeof IntersectionObserver === 'undefined')
      return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect()
          loadMore()
        }
      },
      { rootMargin: '160px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [nextPageToken, loading, error, loadMore])
  const activeProvider = accounts.find((account) => account.id === state.activeAccountId)?.provider
  const drives = accountChoices.filter(
    (account) => driveScope === 'all' || account.provider === driveScope,
  )
  const providers = [
    ...new Map(
      accountChoices.map((account) => [account.provider, account.providerLabel]),
    ).entries(),
  ]
  function openDrive(id: string) {
    state.selectAccount(id)
    setDriveScope(null)
  }
  function chooseProvider(provider: string) {
    const matches = accounts.filter((account) => account.provider === provider)
    if (matches.length === 1) openDrive(matches[0].id)
    else setDriveScope(provider)
  }
  const hasAppliedFilters = searching || state.fileType !== 'all'

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') state.refresh()
  }

  function handlePendingMoveRetry(retryId: string, name: string) {
    if (window.confirm(`${t('retrySourceTrash')}: ${name}?`)) {
      state.pendingMoveRetry.mutate(retryId)
    }
  }

  return {
    ...state,
    batch,
    setBatch,
    closeBatch: () => setBatch(null),
    folderMove,
    drop,
    uploadReason,
    searching,
    overview,
    catalogErrors: combined ? catalog.errors : [],
    showDrives: overview && !combined,
    combined,
    loading,
    error,
    nextPageToken,
    loadMore,
    sentinel,
    drives,
    providers,
    chooseProvider,
    browseProvider: driveScope ?? activeProvider ?? 'all',
    fileInput,
    handleSearchKeyDown,
    hasAppliedFilters,
    filesLabel: t('files').toLowerCase(),
    hasAccount: !!state.activeAccountId,
    emptyMessage: hasAppliedFilters
      ? t('noResults')
      : state.activeAccountId
        ? t('emptyFolder')
        : t('connectToBrowse'),
    searchChanged: (event: ChangeEvent<HTMLInputElement>) =>
      state.setSearchQuery(event.target.value),
    chooseFile: () => fileInput.current?.click(),
    uploadChanged: (event: ChangeEvent<HTMLInputElement>) => {
      void state.uploadFiles(Array.from(event.target.files ?? []))
      event.currentTarget.value = ''
    },
    listView: () => state.setView('list'),
    gridView: () => state.setView('grid'),
    transferOpenChanged: (open: boolean) => {
      if (!open && !state.transferring) state.setTransferTarget(null)
    },
    files: files.map((file) =>
      fileEntry(
        file,
        {
          ...state,
          navigateFolder: (item) => {
            if (combined && item.accountId && (item.type === 'FOLDER' || item.shortcut))
              openDrive(item.accountId)
            state.navigateFolder(item)
          },
        },
        t,
      ),
    ),
    breadcrumbs: (combined ? [{ id: undefined, name: t('allFiles') }] : state.breadcrumbs).map(
      (crumb, index) => ({
        ...crumb,
        key: (crumb.id ?? 'root') + '-' + index,
        first: index === 0,
        last: index === state.breadcrumbs.length - 1,
        open: () => {
          if (!combined) state.navigateBreadcrumb(index)
        },
      }),
    ),
    searchGroups: state.searchGroups.map((group) => ({
      ...group,
      providerLabel: providerLabel(group.provider),
      select: () => openDrive(group.accountId),
      summary:
        group.status === 'error'
          ? group.error || t('error')
          : t('resultCount', { count: group.items.length }),
    })),
    pendingMoves: state.pendingMoves.map((move) => {
      const source = accounts.find((account) => account.id === move.sourceAccountId)
      const name = move.sourceFileName ?? move.sourceFileId
      const retry = state.pendingMoveRetry
      return {
        ...move,
        name,
        source: source?.displayName ?? t('pendingMoveSourceUnavailable'),
        error: retry.variables === move.retryId ? retry.error?.message : undefined,
        disabled: !source || retry.isPending,
        pending: retry.isPending && retry.variables === move.retryId,
        retry: () => handlePendingMoveRetry(move.retryId, name),
      }
    }),
  }
}
