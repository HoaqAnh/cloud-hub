import { useState, type ChangeEvent } from 'react'
import { readThemePreference, saveThemePreference, type ThemePreference } from '@/shared/lib/theme'

export function useTheme() {
  const [theme, setTheme] = useState(readThemePreference)

  function changeTheme(next: ThemePreference) {
    setTheme(next)
    saveThemePreference(next)
  }

  function selectTheme(event: ChangeEvent<HTMLSelectElement>) {
    const value = event.currentTarget.value
    if (value === 'system' || value === 'dark' || value === 'light') changeTheme(value)
  }

  return { theme, changeTheme, selectTheme }
}
