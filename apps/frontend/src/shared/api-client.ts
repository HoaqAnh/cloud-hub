import { readApiError } from '@cloudhub/api-client'
import { getAccessToken } from '../features/auth/api/web-session'

export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers)
  const send = (token: string) => {
    headers.set('Authorization', `Bearer ${token}`)
    return fetch(path, { ...options, credentials: 'omit', redirect: 'error', headers })
  }

  const accessToken = await getAccessToken()
  let response = await send(accessToken)
  if (isBearerChallenge(response.status, response.headers.get('WWW-Authenticate'))) {
    await response.body?.cancel()
    const refreshedToken = await getAccessToken(accessToken)
    response = await send(refreshedToken)
  }
  if (!response.ok) throw await readApiError(response)
  return response
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (!headers.has('Accept')) headers.set('Accept', 'application/json')
  const response = await apiFetch(path, { ...options, headers })
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function isBearerChallenge(status: number, challenge: string | null): boolean {
  return status === 401 && /^Bearer(?:\s|$)/i.test(challenge ?? '')
}
