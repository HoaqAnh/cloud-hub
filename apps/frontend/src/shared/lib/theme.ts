export type ThemePreference = 'system' | 'light' | 'dark'

const storageKey = 'cloudhub:theme'

export function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(storageKey)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // The system scheme is still available when storage is blocked.
  }
  return 'system'
}

export function applyThemePreference(theme: ThemePreference) {
  document.documentElement.dataset.theme = theme
}

export function saveThemePreference(theme: ThemePreference) {
  applyThemePreference(theme)
  try {
    window.localStorage.setItem(storageKey, theme)
  } catch {
    // The preference still applies for this page when storage is blocked.
  }
}
