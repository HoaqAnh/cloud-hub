import { useFileBatch } from './use-file-batch'
import { useState } from 'react'
import type { Account, Breadcrumb, FileItem } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { providerLabel } from '@/shared/utils/format'
import { explorerApi } from '../api/explorer-api'

import { useTransfers } from './use-transfers'
import { useExplorerListing } from './use-explorer-listing'

import { useAccountSelection } from '@/features/accounts'

export function useExplorer(accounts: Account[], t: Translate) {
  const { activeAccountId, selectedAccount, select } = useAccountSelection(accounts)
  const [folderId, setFolderId] = useState<string>()
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>(() => [{ name: t('myDrive') }])
  const [view, setView] = useState<'grid' | 'list'>('list')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const uploads = useFileBatch<{ key: string; name: string; file: File }>()
  const [uploadItems, setUploadItems] = useState<{ key: string; name: string }[]>([])
  const selectedCapabilities = selectedAccount?.capabilities

  const listing = useExplorerListing(accounts, activeAccountId, folderId)
  const { refreshFiles } = listing
  const transfers = useTransfers(accounts, activeAccountId, t, refreshFiles)

  function selectAccount(accountId: string) {
    const account = accounts.find((item) => item.id === accountId)
    select(accountId)
    setFolderId(undefined)
    setBreadcrumbs([
      { name: account ? `${providerLabel(account.provider)} ${t('root')}` : t('myDrive') },
    ])
    listing.setSearchQuery('')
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
      const target = await explorerApi.getFile(
        file.accountId ?? activeAccountId,
        file.shortcutTargetId,
      )
      if (target.type === 'FOLDER') {
        setBreadcrumbs((current) => [...current, { id: target.id, name: target.name }])
        setFolderId(target.id)
      } else {
        previewFile({ ...target, accountId: file.accountId ?? activeAccountId })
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
    void openFile(file, file.previewable ?? false)
  }

  async function createFolder(name: string) {
    if (!activeAccountId || !name.trim()) return
    setError('')
    try {
      await explorerApi.createFolder(activeAccountId, name.trim(), folderId)
      await refreshFiles()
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
      await refreshFiles()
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
      await refreshFiles()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not move item to trash')
    }
  }

  async function uploadFiles(files: File[]) {
    if (
      !files.length ||
      !activeAccountId ||
      uploads.running ||
      selectedCapabilities?.upload === false
    )
      return
    const items = files.map((file) => ({ key: crypto.randomUUID(), name: file.name, file }))
    setUploadItems(items.map(({ key, name }) => ({ key, name })))
    await uploads.run(
      items,
      (item, progress) => explorerApi.upload(activeAccountId, folderId, item.file, progress),
      refreshFiles,
    )
  }

  function refresh() {
    transfers.refreshPending()
    setError('')
    void refreshFiles()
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
    if (
      window.confirm(
        `${t('moveToTrashConfirm')} "${file.name}" ${provider} ${t('toProviderTrash')}`,
      )
    ) {
      void trashFile(file)
    }
  }

  return {
    accounts,
    activeAccountId,
    selectedCapabilities,
    breadcrumbs,
    ...listing,
    ...transfers,
    view,
    setView,
    actionError: error,
    error: error || listing.error,
    loading: loading || listing.loading,
    uploading: uploads.running,
    uploadRows: uploads.rows,
    uploadItems,
    selectAccount,
    navigateFolder,
    navigateBreadcrumb,
    downloadFile,
    refresh,
    uploadFiles,
    uploadFile: (file?: File) => uploadFiles(file ? [file] : []),
    confirmCreateFolder,
    confirmRename,
    confirmTrash,
  }
}
