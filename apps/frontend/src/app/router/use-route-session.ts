import { useEffect } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useAuth } from '@/features/auth'
import { useLocale } from '@/shared/hooks/use-locale'

export function useRouteSession() {
  const auth = useAuth()
  const locale = useLocale()
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const search = useRouterState({ select: (state) => state.location.searchStr })

  useEffect(() => {
    if (auth.user?.authenticated && pathname === '/login') {
      void navigate({ to: '/dashboard', replace: true })
    } else if (auth.user && !auth.user.authenticated && pathname !== '/login') {
      void navigate({ to: '/login', replace: true })
    }
  }, [auth.user, navigate, pathname])

  const oidcResult = pathname === '/login' ? new URLSearchParams(search).get('oidc') : null
  const errors = new Map([
    ['failed', locale.t('googleSignInFailed')],
    ['unavailable', locale.t('googleSignInUnavailable')],
    ['success', locale.t('googleSignInSessionExpired')],
  ])
  return {
    auth,
    locale,
    redirecting: pathname === '/login',
    retry: () => void auth.retry(),
    loginError: oidcResult ? errors.get(oidcResult) : undefined,
  }
}
