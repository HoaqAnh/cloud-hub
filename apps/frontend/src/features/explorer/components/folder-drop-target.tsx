import { useFolderDrop } from '../hooks/use-folder-drop'
import type { ReactNode } from 'react'
import { Button } from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import type { FileEntry } from '../utils/file-entry'

export function FolderDropTarget({
  folder,
  files,
  onMove,
  children,
  t,
}: {
  folder: FileEntry
  files: FileEntry[]
  onMove: () => void
  children: ReactNode
  t: Translate
}) {
  const { active, reason, handlers } = useFolderDrop(files, folder, t, onMove)
  return (
    <div
      data-active={active}
      className="rounded-md data-[active=true]:bg-accent data-[active=true]:ring-2 data-[active=true]:ring-primary"
      {...handlers}
    >
      {children}
      <Button size="sm" variant="outline" disabled={!!reason} onClick={onMove}>
        {reason || t('moveHere')}
      </Button>
    </div>
  )
}
