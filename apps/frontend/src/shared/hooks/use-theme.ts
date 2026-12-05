import { useState, type ChangeEvent } from 'react'
import { readThemePreference, saveThemePreference } from '@/shared/lib/theme'

export function useTheme() {
  const [theme, setTheme] = useState(readThemePreference)

  function changeTheme(event: ChangeEvent<HTMLSelectElement>) {
    const next = event.currentTarget.value
    if (next !== 'light' && next !== 'dark' && next !== 'system') return
    setTheme(next)
    saveThemePreference(next)
  }

  return { theme, changeTheme }
}
