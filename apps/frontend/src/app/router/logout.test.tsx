// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { openPage } from '../../../test/render-route'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('redirects a signed-in Login visit to Dashboard and returns to Login on logout', async () => {
  const { calls, history } = await openPage('/login', [], (url) => (url === '/api/auth/logout' ? new Response(null, { status: 204 }) : undefined))
  await screen.findByRole('heading', { name: 'Overview' })
  expect(history.location.pathname).toBe('/dashboard')
  fireEvent.keyDown(screen.getByRole('button', { name: /Account menu/ }), { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
  await screen.findByRole('link', { name: 'Sign in with Google' })
  await waitFor(() => expect(history.location.pathname).toBe('/login'))
  expect(calls.mock.calls.find(([url]) => url === '/api/auth/logout')?.[1]?.method).toBe('POST')
})
