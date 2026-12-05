import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { AppRoot } from './app-root'
import { DashboardRoute, ExplorerRoute, DashboardRedirect, LoginRoute } from './route-views'

const rootRoute = createRootRoute({
  component: AppRoot,
  notFoundComponent: DashboardRedirect,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: DashboardRedirect,
})

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginRoute,
})

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  component: DashboardRoute,
})

const explorerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/explorer',
  component: ExplorerRoute,
})

const routeTree = rootRoute.addChildren([indexRoute, loginRoute, dashboardRoute, explorerRoute])

export const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
