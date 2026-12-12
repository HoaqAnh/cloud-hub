import type { AuthUser } from '@cloudhub/contracts'

import type { Locale } from '@cloudhub/i18n'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '@/shared/hooks/use-theme'

const themes = [
  { value: 'system', label: 'themeSystem', icon: Monitor },
  { value: 'light', label: 'themeLight', icon: Sun },
  { value: 'dark', label: 'themeDark', icon: Moon },
] as const

export function useAppLayout(user: AuthUser, locale: Locale, onChangeLocale: (locale: Locale) => void) {
  const { theme, changeTheme } = useTheme()
  const username = user.username || 'CloudHub user'
  return {
    username,
    themeOptions: themes.map((option) => ({ ...option, selected: theme === option.value, select: () => changeTheme(option.value) })),
    languageOptions: (['vi', 'en'] as const).map((value) => ({ value, selected: locale === value, select: () => onChangeLocale(value) })),
    initials: username.slice(0, 2).toUpperCase(),
  }
}
