// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { openPage } from '../../../test/render-route'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it.each(['/login?oidc=failed', '/explorer'])(
  'shows Google sign-in for a guest visiting %s',
  async (path) => {
    const { history } = await openPage(path, [], (url) =>
      url === '/api/auth/me' ? Response.json({ authenticated: false }) : undefined,
    )
    const link = await screen.findByRole('link', { name: 'Sign in with Google' })
    expect(link.getAttribute('href')).toBe('/api/auth/oidc/google')
    await waitFor(() => expect(history.location.pathname).toBe('/login'))
    if (path.includes('oidc')) expect(await screen.findByRole('alert')).toBeDefined()
  },
)
