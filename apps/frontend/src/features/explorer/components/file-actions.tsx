import { useTranslation } from 'react-i18next'
import type { ContextMenuItem } from '@cloudhub/ui'
import type { FileEntry } from '../utils/file-entry'

export function FileMenuItems({ file, Item }: { file: FileEntry; Item: typeof ContextMenuItem }) {
  const { t } = useTranslation()
  return file.menuActions.map(({ label, icon: Icon, disabled, run }) => (
    <Item key={label} disabled={disabled} variant={label === 'explorer.trash' ? 'destructive' : 'default'} onSelect={run}>
      <Icon />
      {t(label)}
    </Item>
  ))
}
