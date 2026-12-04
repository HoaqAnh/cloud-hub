import { Files, LayoutDashboard } from 'lucide-react'
import { useRouterState } from '@tanstack/react-router'
import type { AuthUser } from '@cloudhub/contracts'
import type { Locale } from '@cloudhub/i18n'
const navigation = [
  { to: '/dashboard' as const, label: 'dashboard' as const, icon: LayoutDashboard },
  { to: '/explorer' as const, label: 'explorer' as const, icon: Files },
]

export function useAppLayout(
  user: AuthUser,
  locale: Locale,
  changeLocale: (value: Locale) => void,
) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const username = user.username || 'CloudHub user'
  return {
    username,
    initials: username.slice(0, 2).toUpperCase(),
    toggleLocale: () => changeLocale(locale === 'en' ? 'vi' : 'en'),
    links: navigation.map((link) => ({ ...link, active: link.to === pathname })),
  }
}
