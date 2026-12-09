import type { ContextMenuItem } from '@cloudhub/ui'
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
