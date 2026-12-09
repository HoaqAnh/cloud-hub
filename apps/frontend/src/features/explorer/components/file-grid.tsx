import type { ReactNode } from 'react'
import { EllipsisVertical } from 'lucide-react'
import {
  Button,
  Card,
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import { focusCard, useFileGrid } from '../hooks/use-file-grid'
import { useThumbnail } from '../hooks/use-thumbnail'
import type { FileEntry } from '../utils/file-entry'
import { FileMenuItems } from './file-actions'

function FileThumbnail({ accountId, fileId, fallback }: { accountId: string; fileId: string; fallback: ReactNode }) {
  const { element, url, onError, onLoad } = useThumbnail(accountId, fileId)
  return (
    <span ref={element} className="grid size-full place-items-center">
      {url ? <img src={url} alt="" className="size-full object-cover" onLoad={onLoad} onError={onError} /> : fallback}
    </span>
  )
}

function FileCard({ file, selected, select, handleKeyDown, t }: ReturnType<typeof useFileGrid>[number] & { t: Translate }) {
  const icon = <file.Icon className="size-9" />
  return (
    <Card data-selected={selected} className="relative min-w-0 gap-0 py-0 hover:border-primary/50 data-[selected=true]:border-primary data-[selected=true]:bg-accent">
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <button
            type="button"
            aria-pressed={selected}
            onClick={select}
            onDoubleClick={file.open}
            onKeyDown={handleKeyDown}
            onContextMenu={focusCard}
            className="min-w-0 rounded-xl p-2 text-left focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span
              data-folder={file.isFolder}
              className="grid h-36 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground data-[folder=true]:bg-peach-surface data-[folder=true]:text-peach-foreground"
            >
              {file.hasThumbnail && file.accountId ? <FileThumbnail accountId={file.accountId} fileId={file.id} fallback={icon} /> : icon}
            </span>
            <span className="mt-1 block truncate py-2 pr-9 text-sm font-medium" title={file.name}>
              {file.name}
            </span>
          </button>
        </ContextMenuTrigger>
        <ContextMenuContent aria-label={file.actionsLabel}>
          <ContextMenuGroup>
            <FileMenuItems file={file} t={t} Item={ContextMenuItem} />
          </ContextMenuGroup>
        </ContextMenuContent>
      </ContextMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={file.actionsLabel} className="absolute right-2 bottom-2.5">
            <EllipsisVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <FileMenuItems file={file} t={t} Item={DropdownMenuItem} />
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </Card>
  )
}

export function FileGrid({ files, t }: { files: FileEntry[]; t: Translate }) {
  const cards = useFileGrid(files)
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-2 py-3">
      {cards.map((card) => (
        <FileCard key={card.file.key} {...card} t={t} />
      ))}
    </div>
  )
}
