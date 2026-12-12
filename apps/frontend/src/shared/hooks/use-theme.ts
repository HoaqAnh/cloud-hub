import { useState } from 'react'
import { readThemePreference, saveThemePreference, type ThemePreference } from '@/shared/lib/theme'

export function useTheme() {
  const [theme, setTheme] = useState(readThemePreference)

  function changeTheme(next: ThemePreference) {
    setTheme(next)
    saveThemePreference(next)
  }

  return { theme, changeTheme }
}
