import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import type { Account, Breadcrumb, FileItem } from '@cloudhub/contracts'
import { providerLabel } from '@/shared/utils/format'
import { explorerApi } from '../api/explorer-api'
import { useTransfers } from './use-transfers'
import { useFilePreview } from './use-file-preview'
import { useExplorerListing } from './use-explorer-listing'
import { useAccountSelection } from '@/features/accounts'

export function useExplorer(accounts: Account[]) {
  const { t } = useTranslation()
  const { activeAccountId, selectedAccount, select } = useAccountSelection(accounts)
  const [folderId, setFolderId] = useState<string>()
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>(() => [{ name: t('explorer.myDrive') }])
  const [view, setView] = useState<'grid' | 'list'>('list')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const selectedCapabilities = selectedAccount?.capabilities

  const listing = useExplorerListing(accounts, activeAccountId, folderId)
  const preview = useFilePreview()
  const { refreshFiles } = listing
  const transfers = useTransfers(accounts, activeAccountId, refreshFiles)

  function selectAccount(accountId: string) {
    const account = accounts.find((item) => item.id === accountId)
    select(accountId)
    setFolderId(undefined)
    setBreadcrumbs([{ name: account ? `${providerLabel(account.provider)} ${t('explorer.root')}` : t('explorer.myDrive') }])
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
      const target = await explorerApi.getFile(file.accountId ?? activeAccountId, file.shortcutTargetId)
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
      setError(t('preview.filePopupBlocked'))
      return
    }
    tab.opener = null
    try {
      const { url } = await explorerApi.startFileStream(accountId, file.id, inline)
      tab.location.replace(url)
    } catch (reason) {
      tab.close()
      setError(reason instanceof Error ? reason.message : t('preview.fileOpenFailed'))
    }
  }

  function downloadFile(file: FileItem) {
    void openFile(file, false)
  }

  function previewFile(file: FileItem) {
    const accountId = file.accountId ?? activeAccountId
    if (accountId && preview.open(file, accountId)) return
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
    const name = window.prompt(t('explorer.folderName'))
    if (name?.trim()) void createFolder(name)
  }

  function confirmRename(file: FileItem) {
    const name = window.prompt(t('explorer.newName'), file.name)
    if (name?.trim() && name.trim() !== file.name) void renameFile(file, name)
  }

  function confirmTrash(file: FileItem) {
    const accountId = file.accountId ?? activeAccountId
    const account = accounts.find((item) => item.id === accountId)
    const provider = account ? providerLabel(account.provider) : 'cloud'
    if (window.confirm(`${t('explorer.moveToTrashConfirm')} "${file.name}" ${provider} ${t('explorer.toProviderTrash')}`)) {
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
    uploading,
    uploadProgress,
    selectAccount,
    navigateFolder,
    navigateBreadcrumb,
    downloadFile,
    preview,
    refresh,
    uploadFile,
    confirmCreateFolder,
    confirmRename,
    confirmTrash,
  }
}
