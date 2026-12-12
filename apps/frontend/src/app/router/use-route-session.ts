import { useTranslation } from 'react-i18next'
import { useEffect } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useAuth } from '@/features/auth'

export function useRouteSession() {
  const auth = useAuth()
  const { t } = useTranslation()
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
    ['failed', t('auth.googleSignInFailed')],
    ['unavailable', t('auth.googleSignInUnavailable')],
    ['success', t('auth.googleSignInSessionExpired')],
  ])
  return {
    auth,
    redirecting: pathname === '/login',
    retry: () => void auth.retry(),
    loginError: oidcResult ? errors.get(oidcResult) : undefined,
  }
}
