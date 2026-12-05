import { useState, useEffect, useRef, type DragEvent, type ChangeEvent } from 'react'
import type { Translate } from '@cloudhub/i18n'
import type { Account } from '@cloudhub/contracts'
import type { BatchRequest } from '../types'
import type { FileEntry } from '../utils/file-entry'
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
  const preview = useRef<HTMLSpanElement>(null)
  const selected = files.filter((file) => keys.includes(file.key))
  const label = (count: number) => t('selectedFiles', { count })

  function dismiss() {
    setGroup([])
    setHover('')
  }

  useEffect(() => {
    if (!group.length) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') dismiss()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [group])

  function startDrag(event: DragEvent, file: FileEntry) {
    const dragged = keys.includes(file.key) ? selected : [file]
    event.dataTransfer.setData('application/x-cloudhub-files', String(dragged.length))
    event.dataTransfer.effectAllowed = 'copyMove'
    if (preview.current) {
      preview.current.textContent = label(dragged.length)
      event.dataTransfer.setDragImage(preview.current, 0, 0)
    }
    setKeyboardActions(false)
    setGroup(dragged)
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

  const entries = files.map((file) => ({
    ...file,
    checked: keys.includes(file.key),
    selectLabel: t('selectFile') + ' ' + file.name,
    startDrag: (event: DragEvent) => {
      if (file.isFile) startDrag(event, file)
      else event.preventDefault()
    },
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
      over: (event: DragEvent) => {
        if (!reason && event.dataTransfer.types.includes('application/x-cloudhub-files')) {
          event.preventDefault()
          event.dataTransfer.dropEffect = action === 'move' || action === 'trash' ? 'move' : 'copy'
          setHover(action)
        }
      },
      leave: () => setHover(''),
      drop: (event: DragEvent) => {
        if (event.dataTransfer.types.includes('application/x-cloudhub-files')) {
          event.preventDefault()
          activate(action)
        }
      },
      activate: () => activate(action),
    }
  })
  const total =
    details.length && details.every((file) => file.item.size != null)
      ? formatSize(details.reduce((sum, file) => sum + file.item.size!, 0))
      : ''
  return {
    preview,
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
