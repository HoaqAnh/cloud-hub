export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export async function readApiError(response: Response): Promise<ApiError> {
  const body = await response.text()
  let message = body || `Request failed (${response.status})`
  let code: string | undefined
  if (body) {
    try {
      const detail = JSON.parse(body) as {
        detail?: string
        title?: string
        code?: string
      }
      message = detail.detail || detail.title || message
      code = detail.code
    } catch {
      // Keep the response body as the error message when it is not JSON.
    }
  }
  if (code) message = `${message} [${code}]`
  return new ApiError(message, response.status, code)
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (!headers.has('Accept')) headers.set('Accept', 'application/json')
  const response = await fetch(path, { credentials: 'same-origin', ...options, headers })
  if (!response.ok) throw await readApiError(response)
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
