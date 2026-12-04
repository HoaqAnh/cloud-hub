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
            className="text-slate-400 hover:bg-violet-50 hover:text-violet-700"
          >
            <Download className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={file.copy}
            disabled={file.capabilities?.download === false}
            aria-label={`Copy ${file.name}`}
            className="text-slate-400 hover:bg-violet-50 hover:text-violet-700"
          >
            <Copy className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={file.move}
            disabled={file.capabilities?.download === false || file.capabilities?.trash === false}
            aria-label={`Move ${file.name}`}
            className="text-slate-400 hover:bg-amber-50 hover:text-amber-700"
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
        className="text-slate-400 hover:bg-violet-50 hover:text-violet-700"
      >
        <Pencil className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={file.trash}
        disabled={file.capabilities?.trash === false}
        aria-label={`Move ${file.name} to trash`}
        className="text-slate-400 hover:bg-rose-50 hover:text-rose-600"
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  )
}
