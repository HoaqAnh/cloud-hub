import { ArrowRightLeft, Copy, Download, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@cloudhub/ui'
import type { FileEntry } from '../utils/file-entry'

export function FileActions({ file }: { file: FileEntry }) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      {file.isFile && (
        <>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={file.download}
            aria-label={`Download ${file.name}`}
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <Download className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={file.copy}
            disabled={file.capabilities?.download === false}
            aria-label={`Copy ${file.name}`}
            className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <Copy className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={file.move}
            disabled={file.capabilities?.download === false || file.capabilities?.trash === false}
            aria-label={`Move ${file.name}`}
            className="text-muted-foreground hover:bg-warning-surface hover:text-warning"
          >
            <ArrowRightLeft className="size-4" />
          </Button>
        </>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={file.rename}
        disabled={file.capabilities?.rename === false}
        aria-label={`Rename ${file.name}`}
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      >
        <Pencil className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={file.trash}
        disabled={file.capabilities?.trash === false}
        aria-label={`Move ${file.name} to trash`}
        className="text-muted-foreground hover:bg-destructive-surface hover:text-destructive"
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  )
}
