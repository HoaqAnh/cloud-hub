import { Button, type ContextMenuItem } from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import type { FileEntry } from '../utils/file-entry'

export function FileMenuItems({ file, t, Item }: { file: FileEntry; t: Translate; Item: typeof ContextMenuItem }) {
  return file.menuActions.map(({ label, icon: Icon, disabled, run }) => (
    <Item key={label} disabled={disabled} variant={label === 'trash' ? 'destructive' : 'default'} onSelect={run}>
      <Icon />
      {t(label)}
    </Item>
  ))
}

export function FileActions({ file, t }: { file: FileEntry; t: Translate }) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      {file.actions.map(({ label, icon: Icon, disabled, run }) => (
        <Button
          key={label}
          variant="ghost"
          size="icon-sm"
          onClick={run}
          disabled={disabled}
          aria-label={`${t(label)} ${file.name}`}
          className={
            label === 'trash'
              ? 'text-muted-foreground hover:bg-destructive-surface hover:text-destructive'
              : label === 'move'
                ? 'text-muted-foreground hover:bg-warning-surface hover:text-warning'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
          }
        >
          <Icon className="size-4" />
        </Button>
      ))}
    </div>
  )
}
