import { useEffect, useMemo, useState } from 'react'
import type { Account, Breadcrumb, FileItem } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { providerLabel } from '@/shared/utils/format'
import { explorerApi } from '../api/explorer-api'

import { useTransfers } from './use-transfers'
import { useExplorerListing } from './use-explorer-listing'

const selectedAccountStorageKey = 'cloudhub:selected-account'

export function useExplorer(accounts: Account[], t: Translate) {
  const [selectedAccountId, setSelectedAccountId] = useState(() =>
    window.localStorage.getItem(selectedAccountStorageKey),
  )
  const [folderId, setFolderId] = useState<string>()
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>(() => [{ name: t('myDrive') }])
  const [view, setView] = useState<'grid' | 'list'>('list')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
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

  const listing = useExplorerListing(accounts, activeAccountId, folderId)
  const { refreshFiles } = listing
  const transfers = useTransfers(accounts, activeAccountId, t, refreshFiles)

  function selectAccount(accountId: string) {
    const account = accounts.find((item) => item.id === accountId)
    setSelectedAccountId(accountId)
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

  async function uploadFile(file: File | undefined) {
    if (!file || !activeAccountId) return
    setUploading(true)
    setUploadProgress(0)
    setError('')
    try {
      await explorerApi.upload(activeAccountId, folderId, file, setUploadProgress)
      await refreshFiles()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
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
    selectedAccount,
    activeAccountId,
    selectedCapabilities,
    folderId,
    breadcrumbs,
    ...listing,
    ...transfers,
    view,
    setView,
    error: error || listing.error,
    loading: loading || listing.loading,
    uploading,
    uploadProgress,
    selectAccount,
    navigateFolder,
    navigateBreadcrumb,
    downloadFile,
    previewFile,
    refresh,
    uploadFile,
    confirmCreateFolder,
    confirmRename,
    confirmTrash,
  }
}
