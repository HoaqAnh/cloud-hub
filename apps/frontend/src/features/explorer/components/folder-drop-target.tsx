import { useFolderDrop } from '../hooks/use-folder-drop'
import type { ReactNode } from 'react'
import { Button } from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import type { FileEntry } from '../utils/file-entry'

export function FolderDropTarget({
  folder,
  active,
  files,
  onMove,
  children,
  t,
}: {
  folder: FileEntry
  active: boolean
  files: FileEntry[]
  onMove: () => void
  children: ReactNode
  t: Translate
}) {
  const { reason, dropId } = useFolderDrop(files, folder, t)
  return (
    <div
      data-active={active && !reason}
      className="rounded-md data-[active=true]:bg-accent data-[active=true]:ring-2 data-[active=true]:ring-primary"
      data-file-drop={dropId}
    >
      {children}
      <Button size="sm" variant="outline" disabled={!!reason} onClick={onMove}>
        {reason || t('moveHere')}
      </Button>
    </div>
  )
}
