import { ApiError } from '@cloudhub/api-client'
import { apiFetch, apiRequest, getAccessToken, isBearerChallenge } from '@/features/auth'
import type { FileItem, SearchGroup } from '@cloudhub/contracts'

import type { FilePage, PendingMove } from '../types'

export const explorerApi = {
  listFiles: (
    accountId: string,
    parentId: string | undefined,
    pageToken: string,
    type: string,
    sort: string,
    signal?: AbortSignal,
  ) => {
    const query = new URLSearchParams({ type, sort })
    if (parentId) query.set('folderId', parentId)
    if (pageToken) query.set('pageToken', pageToken)
    return apiRequest<FilePage>(`/api/accounts/${accountId}/files?${query}`, { signal })
  },

  catalog: (id: string, type: string, token: string, signal: AbortSignal) => {
    const params = new URLSearchParams({ type })
    if (token) params.set('pageToken', token)
    return apiRequest<FilePage>(`/api/accounts/${id}/catalog?${params}`, { signal })
  },

  search: (query: string, type: string, sort: string, providers: string) => {
    const params = new URLSearchParams({ q: query, type, sort })
    if (providers !== 'all') params.set('providers', providers)
    return apiRequest<{ groups: SearchGroup[] }>(`/api/search?${params}`)
  },

  getFile: (accountId: string, fileId: string) =>
    apiRequest<FileItem>(`/api/accounts/${accountId}/files/${encodeURIComponent(fileId)}`),

  createFolder: (accountId: string, name: string, parentId?: string) => {
    const query = new URLSearchParams({ name })
    if (parentId) query.set('parentId', parentId)
    return apiRequest<FileItem>(`/api/accounts/${accountId}/folders?${query}`, {
      method: 'POST',
    })
  },

  rename: (accountId: string, fileId: string, name: string) =>
    apiRequest<FileItem>(
      `/api/accounts/${accountId}/files/${encodeURIComponent(fileId)}?name=${encodeURIComponent(name)}`,
      { method: 'PATCH' },
    ),

  trash: (accountId: string, fileId: string) =>
    apiRequest<{ trashed: boolean }>(
      `/api/accounts/${accountId}/files/${encodeURIComponent(fileId)}`,
      { method: 'DELETE' },
    ),

  transfer: (payload: {
    sourceAccountId: string
    sourceFileId: string
    destinationAccountId: string
    destinationFolderId: string | null
    mode: 'COPY' | 'MOVE'
  }) =>
    apiRequest<{
      copiedFile: FileItem
      moved: boolean
      sourceFileId: string
      retryId?: string | null
    }>('/api/transfers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  listPendingMoves: () => apiRequest<PendingMove[]>('/api/transfers/pending'),

  retryMove: (retryId: string) =>
    apiRequest<{ moved: boolean }>(`/api/transfers/${encodeURIComponent(retryId)}/retry-source`, {
      method: 'POST',
    }),

  upload: async (
    accountId: string,
    folderId: string | undefined,
    file: File,
    onProgress: (progress: number) => void,
  ) => {
    const send = (token: string) =>
      new Promise<string | undefined>((resolve, reject) => {
        const formData = new FormData()
        formData.append('file', file)
        const query = folderId ? `?parentId=${encodeURIComponent(folderId)}` : ''
        const request = new XMLHttpRequest()
        request.open('POST', `/api/accounts/${accountId}/files${query}`)
        request.setRequestHeader('Authorization', `Bearer ${token}`)
        request.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            onProgress(Math.round((event.loaded / event.total) * 100))
          }
        }
        request.onload = () => {
          if (request.status >= 200 && request.status < 300) {
            resolve(undefined)
            return
          }
          if (isBearerChallenge(request.status, request.getResponseHeader('WWW-Authenticate'))) {
            resolve(token)
            return
          }

          let message = request.responseText || `Upload failed (${request.status})`
          let code: string | undefined
          if (request.responseText) {
            try {
              const body = JSON.parse(request.responseText) as {
                detail?: string
                title?: string
                code?: string
              }
              message = body.detail || body.title || message
              code = body.code
            } catch {
              // The provider may return plain text for upload failures.
            }
          }
          reject(new ApiError(code ? `${message} [${code}]` : message, request.status, code))
        }
        request.onerror = () => reject(new Error('Network error while uploading'))
        request.send(formData)
      })
    const rejected = await send(await getAccessToken())
    if (rejected) {
      const expiredAgain = await send(await getAccessToken(rejected))
      if (expiredAgain) throw new ApiError('Upload authorization expired', 401)
    }
  },

  startFileStream: (accountId: string, fileId: string, inline: boolean) =>
    apiRequest<{ url: string }>(
      `/api/accounts/${accountId}/files/${encodeURIComponent(fileId)}/stream?inline=${inline}`,
      { method: 'POST', credentials: 'same-origin' },
    ),

  thumbnail: async (accountId: string, fileId: string, signal: AbortSignal) => {
    const response = await apiFetch(
      `/api/accounts/${accountId}/files/${encodeURIComponent(fileId)}/thumbnail`,
      { cache: 'no-store', signal },
    )
    return response.blob()
  },

  previewPdf: async (accountId: string, fileId: string, signal: AbortSignal) => {
    const { url } = await explorerApi.startFileStream(accountId, fileId, true)
    const response = await fetch(url, { cache: 'no-store', credentials: 'same-origin', signal })
    if (!response.ok) throw new Error('Could not load PDF')
    const blob = await response.blob()
    return blob.slice(0, blob.size, 'application/pdf')
  },
}
