import { useRef, type ChangeEvent, type KeyboardEvent } from 'react'
import type { Account } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { providerLabel } from '@/shared/utils/format'
import { fileEntry } from '../utils/file-entry'
import { useExplorer } from './use-explorer'

export function useExplorerContent(accounts: Account[], t: Translate) {
  const state = useExplorer(accounts, t)
  const fileInput = useRef<HTMLInputElement>(null)
  const hasAppliedFilters =
    Boolean(state.searchQuery.trim()) || state.fileType !== 'all' || state.providerFilter !== 'all'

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
      void state.uploadFile(event.target.files?.[0])
      event.currentTarget.value = ''
    },
    listView: () => state.setView('list'),
    gridView: () => state.setView('grid'),
    transferOpenChanged: (open: boolean) => {
      if (!open && !state.transferring) state.setTransferTarget(null)
    },
    accountChoices: accounts.map((account) => ({
      ...account,
      providerLabel: providerLabel(account.provider),
      selected: state.activeAccountId === account.id,
      select: () => state.selectAccount(account.id),
    })),
    files: state.files.map((file) => fileEntry(file, state, t)),
    breadcrumbs: state.breadcrumbs.map((crumb, index) => ({
      ...crumb,
      key: (crumb.id ?? 'root') + '-' + index,
      first: index === 0,
      last: index === state.breadcrumbs.length - 1,
      open: () => state.navigateBreadcrumb(index),
    })),
    searchGroups: state.searchGroups.map((group) => ({
      ...group,
      providerLabel: providerLabel(group.provider),
      select: () => state.selectAccount(group.accountId),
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
