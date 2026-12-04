import { ApiError, apiRequest } from '@cloudhub/api-client'

interface AccessToken {
  accessToken: string
  expiresAt: string
}

const signedOut = () => new ApiError('CloudHub session is unavailable', 401, 'SESSION_INVALID')
const listeners = new Set<() => void>()
let token: AccessToken | undefined
let refreshPending: Promise<AccessToken> | undefined
let sessionVersion = 0
let sessionEnded = false
let loggingOut = false

function endSession() {
  sessionEnded = true
  sessionVersion += 1
  token = undefined
  refreshPending = undefined
  listeners.forEach((listener) => listener())
}

export function onSessionEnd(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

async function csrfPost<T>(path: string): Promise<T> {
  const send = async () => {
    const { headerName, token } = await apiRequest<{ headerName: string; token: string }>(
      '/api/auth/csrf',
      { cache: 'no-store' },
    )
    return apiRequest<T>(path, { method: 'POST', headers: { [headerName]: token } })
  }

  try {
    return await send()
  } catch (error) {
    // Another tab may have initialized a different CSRF cookie concurrently.
    if (error instanceof ApiError && error.status === 403) return send()
    throw error
  }
}

async function renew(version: number) {
  try {
    const next = await csrfPost<AccessToken>('/api/auth/refresh')
    if (version !== sessionVersion || loggingOut) throw signedOut()
    token = next
    return next
  } catch (error) {
    if (
      version === sessionVersion &&
      !loggingOut &&
      error instanceof ApiError &&
      error.code === 'SESSION_INVALID'
    )
      endSession()
    throw error
  } finally {
    if (version === sessionVersion) refreshPending = undefined
  }
}

export async function getAccessToken(rejected?: string): Promise<string> {
  if (sessionEnded || loggingOut) throw signedOut()
  if (
    token &&
    token.accessToken !== rejected &&
    Date.parse(token.expiresAt) - Date.now() > 15_000
  ) {
    return token.accessToken
  }

  refreshPending ??= renew(sessionVersion)
  return (await refreshPending).accessToken
}

export async function logoutWebSession(): Promise<void> {
  loggingOut = true
  token = undefined
  sessionVersion += 1
  refreshPending = undefined
  try {
    await csrfPost('/api/auth/logout')
    endSession()
  } finally {
    loggingOut = false
  }
}
