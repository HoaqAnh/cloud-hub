import { useTranslation } from 'react-i18next'
import type { Locale } from '@cloudhub/i18n'
import { localeStorageKey } from '../lib/i18n'

export function useLocale() {
  const { i18n } = useTranslation()
  const locale: Locale = i18n.resolvedLanguage === 'vi' ? 'vi' : 'en'

  function setLocale(nextLocale: Locale) {
    window.localStorage.setItem(localeStorageKey, nextLocale)
    void i18n.changeLanguage(nextLocale)
  }

  return { locale, setLocale }
}
