import { useTranslation } from 'react-i18next'
import { useTheme } from '@/shared/hooks/use-theme'

export function ThemeSelect() {
  const { t } = useTranslation()
  const { theme, selectTheme } = useTheme()

  return (
    <select aria-label={t('layout.appearance')} className="h-9 max-w-28 shrink-0 rounded-md border border-input bg-card px-2 text-xs text-foreground" value={theme} onChange={selectTheme}>
      <option value="system">{t('layout.themeSystem')}</option>
      <option value="light">{t('layout.themeLight')}</option>
      <option value="dark">{t('layout.themeDark')}</option>
    </select>
  )
}
