import type { Translate } from '@cloudhub/i18n'
import { useTheme } from '@/shared/hooks/use-theme'

export function ThemeSelect({ t }: { t: Translate }) {
  const { theme, changeTheme } = useTheme()

  return (
    <select
      aria-label={t('appearance')}
      className="h-9 max-w-28 shrink-0 rounded-md border border-input bg-card px-2 text-xs text-foreground"
      value={theme}
      onChange={changeTheme}
    >
      <option value="system">{t('themeSystem')}</option>
      <option value="light">{t('themeLight')}</option>
      <option value="dark">{t('themeDark')}</option>
    </select>
  )
}
