import { useTranslation } from 'react-i18next'
import { useRouteSession } from './use-route-session'
import { Outlet } from '@tanstack/react-router'
import { Alert, AlertDescription, Button } from '@cloudhub/ui'
import { AppLayout } from '../app-layout'
import { LoginPage } from '../pages/login'

import { LoadingPage } from '@/shared/components/loading-page'

function AuthErrorPage({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { t } = useTranslation()
  return (
    <main className="grid min-h-screen place-items-center bg-background px-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7">
        <h1 className="text-lg font-semibold text-foreground">{t('auth.unableToVerifySession')}</h1>
        <Alert variant="destructive" className="mt-4">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
        <Button onClick={onRetry} className="mt-5">
          {t('common.tryAgain')}
        </Button>
      </div>
    </main>
  )
}

export function AppRoot() {
  const { t } = useTranslation()
  const { auth, redirecting, retry, loginError } = useRouteSession()
  if (auth.isLoading) return <LoadingPage label={t('layout.loadingCloudHub')} />
  if (auth.error) {
    return <AuthErrorPage error={auth.error} onRetry={retry} />
  }
  if (!auth.user?.authenticated) {
    return <LoginPage error={loginError} />
  }
  if (redirecting) return <LoadingPage label={t('layout.loadingCloudHub')} />

  return (
    <AppLayout user={auth.user} onLogout={auth.logout} isLoggingOut={auth.isLoggingOut} logoutError={auth.logoutError}>
      <Outlet />
    </AppLayout>
  )
}
