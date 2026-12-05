import { useRouteSession } from './use-route-session'
import { Outlet } from '@tanstack/react-router'
import { Alert, AlertDescription, Button } from '@cloudhub/ui'
import type { Translate } from '@cloudhub/i18n'
import { AppLayout } from '../app-layout'
import { LoginPage } from '../pages/login'

import { LoadingPage } from '@/shared/components/loading-page'

function AuthErrorPage({ error, onRetry, t }: { error: Error; onRetry: () => void; t: Translate }) {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7">
        <h1 className="text-lg font-semibold text-foreground">{t('unableToVerifySession')}</h1>
        <Alert variant="destructive" className="mt-4">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
        <Button onClick={onRetry} className="mt-5">
          {t('tryAgain')}
        </Button>
      </div>
    </main>
  )
}

export function AppRoot() {
  const { auth, locale, redirecting, retry, loginError } = useRouteSession()
  if (auth.isLoading) return <LoadingPage label={locale.t('loadingCloudHub')} />
  if (auth.error) {
    return <AuthErrorPage error={auth.error} onRetry={retry} t={locale.t} />
  }
  if (!auth.user?.authenticated) {
    return <LoginPage t={locale.t} error={loginError} />
  }
  if (redirecting) return <LoadingPage label={locale.t('loadingCloudHub')} />

  return (
    <AppLayout
      user={auth.user}
      locale={locale.locale}
      t={locale.t}
      onChangeLocale={locale.setLocale}
      onLogout={auth.logout}
      isLoggingOut={auth.isLoggingOut}
      logoutError={auth.logoutError}
    >
      <Outlet />
    </AppLayout>
  )
}
