import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const csrf = () => Response.json({ headerName: 'X-CSRF-TOKEN', token: 'csrf-token' })
const session = (accessToken: string) =>
  Response.json({
    accessToken,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  })

beforeEach(() => vi.resetModules())
afterEach(() => vi.unstubAllGlobals())

describe('web API client', () => {
  it('restores the web session once for concurrent requests and sends bearer on business mutations', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(session('access'))
      .mockResolvedValueOnce(Response.json({ authenticated: true }))
      .mockResolvedValueOnce(Response.json({ moved: true }))
    vi.stubGlobal('fetch', fetchMock)
    const { apiRequest } = await import('./api-client')

    await expect(
      Promise.all([
        apiRequest('/api/auth/me'),
        apiRequest('/api/transfers/example/retry-source', { method: 'POST' }),
      ]),
    ).resolves.toEqual([{ authenticated: true }, { moved: true }])

    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
      '/api/auth/csrf',
      '/api/auth/refresh',
      '/api/auth/me',
      '/api/transfers/example/retry-source',
    ])
    expect(fetchMock.mock.calls[1][1].headers.get('X-CSRF-TOKEN')).toBe('csrf-token')
    expect(fetchMock.mock.calls[3][1].headers.get('Authorization')).toBe('Bearer access')
    expect(fetchMock.mock.calls[3][1].headers.has('X-CSRF-TOKEN')).toBe(false)
    expect(fetchMock.mock.calls[3][1].credentials).toBe('omit')
  })

  it('retries a bearer challenge once while preserving provider authentication errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(session('old'))
      .mockResolvedValueOnce(
        new Response(null, { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } }),
      )
      .mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(session('fresh'))
      .mockResolvedValueOnce(
        Response.json(
          {
            detail: 'Account needs reconnect',
            code: 'PROVIDER_UNAUTHORIZED',
          },
          { status: 401 },
        ),
      )
    vi.stubGlobal('fetch', fetchMock)
    const { apiRequest } = await import('./api-client')

    await expect(apiRequest('/api/files')).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Account needs reconnect [PROVIDER_UNAUTHORIZED]',
      status: 401,
      code: 'PROVIDER_UNAUTHORIZED',
    })
    expect(fetchMock).toHaveBeenCalledTimes(6)
    expect(fetchMock.mock.calls[5][1].headers.get('Authorization')).toBe('Bearer fresh')
  })

  it('clears the session when refresh is denied and stops further refresh attempts', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(csrf())
      .mockResolvedValueOnce(Response.json({ code: 'SESSION_INVALID' }, { status: 401 }))
    vi.stubGlobal('fetch', fetchMock)
    const { apiRequest } = await import('./api-client')
    const { onSessionEnd } = await import('../features/auth/api/web-session')
    const listener = vi.fn()
    const unsubscribe = onSessionEnd(listener)

    await expect(apiRequest('/api/accounts')).rejects.toMatchObject({ status: 401 })
    await expect(apiRequest('/api/accounts')).rejects.toMatchObject({ status: 401 })
    expect(listener).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    unsubscribe()
  })
})
