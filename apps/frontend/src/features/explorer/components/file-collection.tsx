import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '@cloudhub/ui'
import { FileRow, FileCard } from './file-views'
import { FolderDropTarget } from './folder-drop-target'
import { useFileCollection, type CollectionProps } from '../hooks/use-file-collection'

export function FileCollection(props: CollectionProps) {
  const state = useFileCollection(props)
  const { view, t } = props
  return (
    <>
      <span
        ref={state.drag.preview}
        hidden
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-50 rounded-md bg-card px-3 py-2 shadow"
      >
        {state.groupLabel}
      </span>
      <div aria-live="polite" className="sr-only">
        {state.selectedLabel}
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={!state.selectedCount}
        onClick={state.showActions}
      >
        {t('fileActions')} · {state.selectedCount}
      </Button>
      {state.group.length > 0 && (
        <div
          role="group"
          aria-label={t('fileActions')}
          className="fixed inset-x-2 bottom-3 z-40 mx-auto flex max-h-[45dvh] max-w-3xl flex-wrap items-center justify-center gap-2 overflow-y-auto rounded-lg border bg-card p-3 shadow"
        >
          <span>{state.groupLabel}</span>
          {state.targets.map((action) => (
            <Button
              key={action.action}
              autoFocus={state.keyboardActions && action.action === 'fileInfo'}
              className="h-auto min-h-11 min-w-24 flex-1 flex-wrap whitespace-normal py-2"
              variant={action.hovered ? 'default' : 'outline'}
              aria-disabled={!!action.reason}
              data-file-drop={action.reason ? undefined : action.action}
              onClick={action.activate}
            >
              {t(action.action)} {action.reason}
            </Button>
          ))}
          <Button variant="ghost" onClick={state.dismiss}>
            {t('cancel')}
          </Button>
        </div>
      )}
      <div className={state.group.length ? 'opacity-60' : undefined}>
        {view === 'list' && (
          <div className="hidden grid-cols-[minmax(0,1fr)_150px_100px_170px] border-b bg-muted px-4 py-2 text-xs text-muted-foreground md:grid">
            <span>{t('name')}</span>
            <span>{t('modified')}</span>
            <span>{t('size')}</span>
            <span />
          </div>
        )}
        <div
          tabIndex={-1}
          {...state.marquee.handlers}
          className={
            view === 'grid'
              ? 'relative grid select-none grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-2 px-2 pt-3 pb-12'
              : 'relative select-none px-2 pb-12'
          }
        >
          {state.marquee.box && (
            <div
              aria-hidden
              className="pointer-events-none absolute z-10 border border-primary bg-primary/15"
              style={state.marquee.box}
            />
          )}
          {state.entries.map((file) => (
            <div
              key={file.key}
              {...state.drag.handlers}
              onPointerDown={file.beginDrag}
              data-selectable-file={file.isFile ? file.key : undefined}
              data-selected={file.checked}
              className="relative min-w-0 rounded-sm data-[selected=true]:bg-accent data-[selected=true]:ring-2 data-[selected=true]:ring-inset data-[selected=true]:ring-primary data-[selected=true]:[&_[data-slot=card]]:bg-accent"
            >
              {file.isFolder && state.group.length > 0 ? (
                <FolderDropTarget
                  active={file.folderHovered}
                  folder={file}
                  files={state.group}
                  t={t}
                  onMove={file.moveHere}
                >
                  {view === 'list' ? (
                    <FileRow file={file} handle={file.handle} />
                  ) : (
                    <FileCard file={file} handle={file.handle} />
                  )}
                </FolderDropTarget>
              ) : view === 'list' ? (
                <FileRow file={file} handle={file.handle} />
              ) : (
                <FileCard file={file} handle={file.handle} />
              )}
            </div>
          ))}
        </div>
      </div>
      <Dialog open={state.details.length > 0} onOpenChange={state.changeDetails}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('fileInfo')}</DialogTitle>
          </DialogHeader>
          <p>{state.detailsLabel}</p>
          <ul className="max-h-72 overflow-auto">
            {state.details.map((file) => (
              <li key={file.key} className="border-b py-2">
                <strong className="break-all">{file.name}</strong>
                <p>
                  {file.item.mimeType || file.item.type} · {file.size} · {file.accountName} ·{' '}
                  {file.updated}
                </p>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  )
}
