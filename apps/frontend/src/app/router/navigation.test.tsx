// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@cloudhub/ui'
import { accountPreference } from '@/features/accounts/store/account-preference'
import { initializeI18n } from '@/shared/lib/i18n'
import { router as appRouter } from './routes'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function openPage(path: string, accountIds: string[]) {
  const calls = vi.fn(async (url: string) => {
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

it('opens the account chosen on Dashboard in Explorer', async () => {
  const { calls, history } = await openPage('/dashboard', ['Personal', 'Work'])
  const browse = await screen.findAllByRole('button', { name: 'Files' })
  fireEvent.click(browse[1])
  await waitFor(() => expect(history.location.pathname).toBe('/explorer'))
  const choice = await screen.findByRole('button', { name: /Work.*Google Drive/ })
  expect(choice.getAttribute('aria-pressed')).toBe('true')
  expect(calls.mock.calls.some(([url]) => url.startsWith('/api/accounts/Work/files?'))).toBe(true)
})

it('uses the first available account on a direct Explorer visit after a disconnect', async () => {
  accountPreference.getState().select('Disconnected')
  const { calls } = await openPage('/explorer', ['Remaining'])
  const choice = await screen.findByRole('button', { name: /Remaining.*Google Drive/ })
  expect(choice.getAttribute('aria-pressed')).toBe('true')
  expect(localStorage.getItem('cloudhub:selected-account')).toBe('Remaining')
  expect(calls.mock.calls.some(([url]) => url.endsWith('/quota'))).toBe(false)
})
