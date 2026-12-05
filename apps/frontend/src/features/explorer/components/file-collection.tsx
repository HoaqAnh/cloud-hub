import { useEffect, useRef, useState, type DragEvent } from 'react'
import type { Translate } from '@cloudhub/i18n'
import type { Account } from '@cloudhub/contracts'
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '@cloudhub/ui'
import { formatSize } from '@/shared/utils/format'
import type { FileEntry } from '../utils/file-entry'
import { FileRow, FileCard } from './file-views'

import { transferDestinations } from '../utils/batch-destinations'
import type { BatchRequest } from './batch-action-dialog'

interface CollectionProps {
  onAction: (request: BatchRequest) => void
  files: FileEntry[]
  accounts: Account[]
  view: 'list' | 'grid'
  t: Translate
}

export function FileCollection({ files, accounts, view, t, onAction }: CollectionProps) {
  const [keys, setKeys] = useState<string[]>([])
  const [group, setGroup] = useState<FileEntry[]>([])
  const [details, setDetails] = useState<FileEntry[]>([])
  const [hover, setHover] = useState('')
  const preview = useRef<HTMLSpanElement>(null)
  const selected = files.filter(file => keys.includes(file.key))
  const label = (count: number) => t('selectedFiles', {count})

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
    setGroup(dragged)
  }
  const View = view === 'list' ? FileRow : FileCard
  const actions = ['fileInfo','trash','move','copy'] as const
  function disabledReason(action: typeof actions[number]) {
    if (action === 'trash' && group.some(file => !file.accountId || file.capabilities?.trash === false)) return t('trashUnavailable')
    if ((action === 'move' || action === 'copy') && !transferDestinations(group,accounts,action).length) return t('noBatchDestination')
    return ''
  }
  function activate(action: typeof actions[number]) {
    if (disabledReason(action)) return
    if (action === 'fileInfo') setDetails(group)
    else onAction({action,files:group})
    dismiss()
  }
  return (
    <>
      <span ref={preview} aria-hidden className="fixed -left-full rounded-md bg-card px-3 py-2 shadow" />
      <div aria-live="polite" className="sr-only">{label(selected.length)}</div>
      {selected.length > 0 && <Button variant="outline" size="sm" onClick={() => setGroup(selected)}>{t('fileActions')} · {selected.length}</Button>}
      {group.length > 0 && <div role="group" aria-label={t('fileActions')} className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3 shadow">
        <span>{label(group.length)}</span>
        {actions.map(action => <Button key={action} autoFocus={action === 'fileInfo'} variant={hover === action ? 'default' : 'outline'}
          aria-disabled={!!disabledReason(action)} onDragOver={event => {if (!disabledReason(action)) {event.preventDefault();setHover(action)}}}
          onDragLeave={() => setHover('')} onDrop={event => {event.preventDefault();activate(action)}} onClick={() => activate(action)}>{t(action)} {disabledReason(action)}</Button>)}
        <Button variant="ghost" onClick={dismiss}>{t('cancel')}</Button>
      </div>}
      <div className={group.length ? 'opacity-60' : undefined}>
        {view === 'list' && <div className="hidden grid-cols-[minmax(0,1fr)_150px_100px_170px] border-b bg-muted px-4 py-2 text-xs text-muted-foreground md:grid">
          <span>{t('name')}</span><span>{t('modified')}</span><span>{t('size')}</span><span />
        </div>}
        <div className={view === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-2 py-3' : undefined}>
          {files.map(file => <div key={file.key} draggable={file.isFile} onDragStart={event => startDrag(event,file)} onDragEnd={dismiss}
            className="relative pl-7">
            {file.isFile && <input type="checkbox" className="absolute left-1 top-4 accent-primary"
              aria-label={t('selectFile')+' '+file.name} checked={keys.includes(file.key)}
              onChange={event => setKeys(event.target.checked ? [...selected.map(item => item.key),file.key] : keys.filter(key => key !== file.key))} />}
            <View file={file} />
          </div>)}
        </div>
      </div>
      <Dialog open={details.length > 0} onOpenChange={open => {if (!open) setDetails([])}}>
        <DialogContent><DialogHeader><DialogTitle>{t('fileInfo')}</DialogTitle></DialogHeader>
          <p>{label(details.length)} {details.length > 0 && details.every(file => file.item.size != null) && ' · '+formatSize(details.reduce((size,file) => size+file.item.size!,0))}</p>
          <ul className="max-h-72 overflow-auto">{details.map(file => <li key={file.key} className="border-b py-2">
            <strong className="break-all">{file.name}</strong>
            <p>{file.item.mimeType || file.item.type} · {file.size} · {accounts.find(account => account.id === file.accountId)?.displayName} · {file.updated}</p>
          </li>)}</ul>
        </DialogContent>
      </Dialog>
    </>
  )
}
