import { useState, useEffect, type PointerEvent, type ChangeEvent } from 'react'
import type { Translate } from '@cloudhub/i18n'
import type { Account } from '@cloudhub/contracts'
import type { BatchRequest } from '../types'
import type { FileEntry } from '../utils/file-entry'
import { useFilePointerDrag } from './use-file-pointer-drag'
import { formatSize } from '@/shared/utils/format'
import { transferDestinations } from '../utils/batch-destinations'
export interface CollectionProps {
  onFolderMove: (files: FileEntry[], folder: FileEntry) => void
  onAction: (request: BatchRequest) => void
  files: FileEntry[]
  accounts: Account[]
  view: 'list' | 'grid'
  t: Translate
}

export function useFileCollection({ files, accounts, t, onAction, onFolderMove }: CollectionProps) {
  const [keys, setKeys] = useState<string[]>([])
  const [group, setGroup] = useState<FileEntry[]>([])
  const [details, setDetails] = useState<FileEntry[]>([])
  const [keyboardActions, setKeyboardActions] = useState(false)
  const [hover, setHover] = useState('')
  const selected = files.filter((file) => keys.includes(file.key))
  const label = (count: number) => t('selectedFiles', { count })

  function dismiss() {
    setGroup([])
    setHover('')
  }

  const actions = ['fileInfo', 'trash', 'move', 'copy'] as const
  function disabledReason(action: (typeof actions)[number]) {
    if (
      action === 'trash' &&
      group.some((file) => !file.accountId || file.capabilities?.trash === false)
    )
      return t('trashUnavailable')
    if (
      (action === 'move' || action === 'copy') &&
      !transferDestinations(group, accounts, action).length
    )
      return t('noBatchDestination')
    return ''
  }
  function activate(action: (typeof actions)[number]) {
    if (disabledReason(action)) return
    if (action === 'fileInfo') setDetails(group)
    else onAction({ action, files: group })
    dismiss()
  }

  const drag = useFilePointerDrag(
    setHover,
    (target) => {
      const action = actions.find((action) => action === target)
      if (action) activate(action)
      else {
        const folder = files.find((file) => file.isFolder && 'folder:' + file.key === target)
        if (folder) onFolderMove(group, folder)
      }
    },
    dismiss,
  )
  useEffect(() => {
    if (!group.length) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        drag.cancel()
        dismiss()
      }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  })

  const entries = files.map((file) => ({
    ...file,
    checked: keys.includes(file.key),
    selectLabel: t('selectFile') + ' ' + file.name,
    beginDrag: (event: PointerEvent) => {
      if (file.isFile)
        drag.begin(event, () => {
          setKeyboardActions(false)
          setGroup(keys.includes(file.key) ? selected : [file])
        })
    },
    folderHovered: hover === 'folder:' + file.key,
    toggle: (event: ChangeEvent<HTMLInputElement>) =>
      setKeys(
        event.target.checked
          ? [...selected.map((item) => item.key), file.key]
          : keys.filter((key) => key !== file.key),
      ),
    moveHere: () => {
      onFolderMove(group, file)
      dismiss()
    },
  }))
  const targets = actions.map((action) => {
    const reason = disabledReason(action)
    return {
      action,
      reason,
      hovered: hover === action,
      activate: () => activate(action),
    }
  })
  const total =
    details.length && details.every((file) => file.item.size != null)
      ? formatSize(details.reduce((sum, file) => sum + file.item.size!, 0))
      : ''
  return {
    drag,
    entries,
    targets,
    group,
    selectedCount: selected.length,
    selectedLabel: label(selected.length),
    groupLabel: label(group.length),
    keyboardActions,
    showActions: () => {
      setKeyboardActions(true)
      setGroup(selected)
    },
    dismiss,
    detailsLabel: [label(details.length), total].filter(Boolean).join(' · '),
    details: details.map((file) => ({
      ...file,
      accountName: accounts.find((account) => account.id === file.accountId)?.displayName,
    })),
    changeDetails: (open: boolean) => {
      if (!open) setDetails([])
    },
  }
}
