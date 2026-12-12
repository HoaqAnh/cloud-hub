import type { AuthUser } from '@cloudhub/contracts'
import { useLocale } from '@/shared/hooks/use-locale'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '@/shared/hooks/use-theme'

const themes = [
  { value: 'system', label: 'layout.themeSystem', icon: Monitor },
  { value: 'light', label: 'layout.themeLight', icon: Sun },
  { value: 'dark', label: 'layout.themeDark', icon: Moon },
] as const

export function useAppLayout(user: AuthUser) {
  const { locale, setLocale } = useLocale()
  const { theme, changeTheme } = useTheme()
  const username = user.username || 'CloudHub user'
  return {
    username,
    themeOptions: themes.map((option) => ({ ...option, selected: theme === option.value, select: () => changeTheme(option.value) })),
    languageOptions: (['vi', 'en'] as const).map((value) => ({ value, selected: locale === value, select: () => setLocale(value) })),
    initials: username.slice(0, 2).toUpperCase(),
  }
}
