import type { ReactNode, ButtonHTMLAttributes } from 'react'
import { Card } from '@cloudhub/ui'
import { useThumbnail } from '../hooks/use-thumbnail'
import type { FileEntry } from '../utils/file-entry'
import { FileActions } from './file-actions'

function FileName({ file }: { file: FileEntry }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-medium text-foreground">{file.displayName}</span>
      <span className="mt-1 block text-xs text-muted-foreground">
        {file.detail} · {file.updated}
      </span>
    </span>
  )
}

interface FileViewProps {
  file: FileEntry
  handle: ButtonHTMLAttributes<HTMLButtonElement>
}
export function FileRow({ file, handle }: FileViewProps) {
  return (
    <div className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3 last:border-0 hover:bg-muted md:grid-cols-[minmax(0,1fr)_150px_100px_170px]">
      <button
        data-file-handle={file.isFile ? true : undefined}
        {...handle}
        className="flex min-w-0 max-w-full justify-self-start items-center gap-3 text-left"
      >
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
            file.isFolder
              ? 'bg-peach-surface text-peach-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          <file.Icon className="size-4.5" />
        </span>
        <FileName file={file} />
      </button>
      <span className="hidden text-xs text-muted-foreground md:block">{file.updated}</span>
      <span className="hidden text-xs text-muted-foreground tabular-nums md:block">
        {file.size}
      </span>
      <span className="flex justify-end">
        <FileActions file={file} />
      </span>
    </div>
  )
}

function FileThumbnail({
  accountId,
  fileId,
  fallback,
}: {
  accountId: string
  fileId: string
  fallback: ReactNode
}) {
  const { element, url, onError } = useThumbnail(accountId, fileId)
  return (
    <span ref={element} className="grid size-full place-items-center">
      {url ? (
        <img
          draggable={false}
          src={url}
          alt=""
          className="size-full object-cover"
          onError={onError}
        />
      ) : (
        fallback
      )}
    </span>
  )
}

export function FileCard({ file, handle }: FileViewProps) {
  const icon = <file.Icon className="size-9" />

  return (
    <Card className="group min-w-0 gap-0 overflow-hidden py-0 transition-colors hover:border-primary/50">
      <button
        data-file-handle={file.isFile ? true : undefined}
        {...handle}
        className="block w-full p-2 text-left"
      >
        <span
          className={`grid h-24 place-items-center overflow-hidden rounded-xl ${
            file.isFolder
              ? 'bg-peach-surface text-peach-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {file.hasThumbnail && file.accountId ? (
            <FileThumbnail
              key={file.key}
              accountId={file.accountId}
              fileId={file.id}
              fallback={icon}
            />
          ) : (
            icon
          )}
        </span>
        <span className="mt-2 block">
          <FileName file={file} />
        </span>
      </button>
      <div className="flex justify-end px-2 pb-2">
        <FileActions file={file} />
      </div>
    </Card>
  )
}
