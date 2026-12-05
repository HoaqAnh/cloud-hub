import { Suspense } from 'react'
import { Navigate } from '@tanstack/react-router'
import { useLocale } from '@/shared/hooks/use-locale'
import { DashboardRouteView, ExplorerRouteView } from './lazy-pages'
function RouteLoading() {
  const { t } = useLocale()
  return (
    <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
      <span className="size-4 animate-spin rounded-full border-2 border-border border-t-primary" />
      {t('loading')}...
    </div>
  )
}

export function DashboardRedirect() {
  return <Navigate to="/dashboard" replace />
}
export function LoginRoute() {
  return null
}
export function DashboardRoute() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <DashboardRouteView />
    </Suspense>
  )
}
export function ExplorerRoute() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <ExplorerRouteView />
    </Suspense>
  )
}
