import {
  useState,
  useEffect,
  useRef,
  type PointerEvent,
  type MouseEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import type { Translate } from '@cloudhub/i18n'
import type { Account } from '@cloudhub/contracts'
import type { BatchRequest } from '../types'
import type { FileEntry } from '../utils/file-entry'
import { useFilePointerDrag } from './use-file-pointer-drag'
import { formatSize } from '@/shared/utils/format'
import { transferDestinations } from '../utils/batch-destinations'
import { useMarqueeSelection } from './use-marquee-selection'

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
  const marquee = useMarqueeSelection(keys, setKeys)
  const anchor = useRef<string | null>(null)
  function selectFile(file: FileEntry, extend: boolean, toggle: boolean) {
    const selectable = files.filter((item) => item.isFile)
    const first = selectable.findIndex((item) => item.key === anchor.current)
    const last = selectable.findIndex((item) => item.key === file.key)
    if (extend && first >= 0) {
      setKeys(
        selectable.slice(Math.min(first, last), Math.max(first, last) + 1).map((item) => item.key),
      )
    } else {
      anchor.current = file.key
      setKeys(
        toggle
          ? keys.includes(file.key)
            ? keys.filter((key) => key !== file.key)
            : [...keys, file.key]
          : [file.key],
      )
    }
  }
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
    handle: file.isFile
      ? {
          'aria-pressed': keys.includes(file.key),
          onClick: (event: MouseEvent) => {
            if (event.detail === 0) file.open()
            else selectFile(file, event.shiftKey, event.ctrlKey || event.metaKey)
          },
          onDoubleClick: file.open,
          onKeyDown: (event: ReactKeyboardEvent) => {
            if (event.key === ' ') {
              event.preventDefault()
              if (!event.repeat) selectFile(file, event.shiftKey, true)
            }
          },
        }
      : { onClick: file.open },
    beginDrag: (event: PointerEvent) => {
      if (!file.isFile || !(event.target as Element).closest('[data-file-handle]')) return
      drag.begin(event, () => {
        setKeyboardActions(false)
        setGroup(keys.includes(file.key) ? selected : [file])
      })
    },
    folderHovered: hover === 'folder:' + file.key,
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
    marquee,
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
