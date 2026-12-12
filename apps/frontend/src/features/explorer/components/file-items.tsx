import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { EllipsisVertical } from 'lucide-react'
import {
  Button,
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
import { focusItem, useFileSelection } from '../hooks/use-file-selection'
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

type View = 'list' | 'grid'

function FileItem({ file, selected, select, handleKeyDown, view }: ReturnType<typeof useFileSelection>[number] & { view: View }) {
  const icon = <file.Icon className={view === 'grid' ? 'size-9' : 'size-4.5'} />
  return (
    <div
      data-selected={selected}
      className={
        view === 'grid'
          ? 'relative min-w-0 rounded-xl border border-border bg-card hover:border-primary/50 data-[selected=true]:border-primary data-[selected=true]:bg-accent'
          : 'relative min-w-0 border-b border-border last:border-0 hover:bg-muted data-[selected=true]:bg-accent data-[selected=true]:ring-1 data-[selected=true]:ring-inset data-[selected=true]:ring-primary'
      }
    >
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <button
            type="button"
            aria-label={file.name}
            aria-pressed={selected}
            onClick={select}
            onDoubleClick={file.open}
            onKeyDown={handleKeyDown}
            onContextMenu={focusItem}
            className={
              view === 'grid'
                ? 'block w-full min-w-0 rounded-xl p-2 text-left focus-visible:outline-2 focus-visible:outline-ring'
                : 'grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-3 pl-4 pr-16 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:grid-cols-[auto_minmax(0,1fr)_150px_100px]'
            }
          >
            <span
              data-folder={file.isFolder}
              data-view={view}
              className="grid place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground data-[folder=true]:bg-peach-surface data-[folder=true]:text-peach-foreground data-[view=grid]:h-36 data-[view=list]:size-10"
            >
              {file.hasThumbnail && file.accountId ? <FileThumbnail accountId={file.accountId} fileId={file.id} fallback={icon} /> : icon}
            </span>
            <span className={view === 'grid' ? 'mt-1 block min-w-0 py-2 pr-9' : 'min-w-0'}>
              <span className="block truncate text-sm font-medium" title={file.name}>
                {view === 'grid' ? file.name : file.displayName}
              </span>
              {view === 'list' && (
                <span className="mt-1 block text-xs text-muted-foreground md:hidden">
                  {file.detail} · {file.updated}
                </span>
              )}
            </span>
            {view === 'list' && (
              <>
                <span className="hidden text-xs text-muted-foreground md:block">{file.updated}</span>
                <span className="hidden text-xs text-muted-foreground tabular-nums md:block">{file.size}</span>
              </>
            )}
          </button>
        </ContextMenuTrigger>
        <ContextMenuContent aria-label={file.actionsLabel}>
          <ContextMenuGroup>
            <FileMenuItems file={file} Item={ContextMenuItem} />
          </ContextMenuGroup>
        </ContextMenuContent>
      </ContextMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={file.actionsLabel} className={view === 'grid' ? 'absolute right-2 bottom-2.5' : 'absolute right-4 top-1/2 -translate-y-1/2'}>
            <EllipsisVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <FileMenuItems file={file} Item={DropdownMenuItem} />
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export function FileItems({ files, view }: { files: FileEntry[]; view: View }) {
  const { t } = useTranslation()
  const items = useFileSelection(files)
  return (
    <div className={view === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-2 py-3' : undefined}>
      {view === 'list' && (
        <div className="hidden grid-cols-[minmax(0,1fr)_150px_100px] gap-3 border-b border-border bg-muted py-2.5 pl-4 pr-16 text-xs font-semibold text-muted-foreground md:grid">
          <span>{t('explorer.name')}</span>
          <span>{t('explorer.modified')}</span>
          <span>{t('explorer.size')}</span>
        </div>
      )}
      {items.map((item) => (
        <FileItem key={item.file.key} {...item} view={view} />
      ))}
    </div>
  )
}
