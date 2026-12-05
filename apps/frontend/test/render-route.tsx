import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { TooltipProvider } from '@cloudhub/ui'
import { initializeI18n } from '@/shared/lib/i18n'
import { router as appRouter } from '@/app/router/routes'

export async function openPage(
  path: string,
  accountIds: string[],
  respond?: (url: string, init?: RequestInit) => Response | undefined,
) {
  const calls = vi.fn(async (url: string, init?: RequestInit) => {
    const response = respond?.(url, init)
    if (response) return response
    if (url === '/api/auth/csrf')
      return Response.json({ headerName: 'X-CSRF-TOKEN', token: 'csrf' })
    if (url === '/api/auth/refresh')
      return Response.json({
        accessToken: 'test',
        expiresAt: new Date(Date.now() + 60000).toISOString(),
      })
    if (url === '/api/auth/me') return Response.json({ authenticated: true, username: 'Test' })
    if (url === '/api/accounts')
      return Response.json(
        accountIds.map((id) => ({
          id,
          displayName: id,
          provider: 'GOOGLE',
          email: '',
          status: 'ACTIVE',
        })),
      )
    if (url.endsWith('/quota')) return Response.json({ usage: 1, limit: 10 })
    if (url === '/api/transfers/pending') return Response.json([])
    if (url.includes('/files?')) return Response.json({ items: [], nextPageToken: '' })
    throw new Error('Unexpected request ' + url)
  })
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', calls)
  const history = createMemoryHistory({ initialEntries: [path] })
  const router = createRouter({ routeTree: appRouter.routeTree, history })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await initializeI18n()
  await router.load()
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>,
  )
  return { calls, history }
}
