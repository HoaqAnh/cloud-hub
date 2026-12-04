// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Account, FileItem } from '@cloudhub/contracts'
import { explorerApi } from '../api/explorer-api'
import { useExplorer } from './use-explorer'

const accounts: Account[] = [
  { id: 'one', displayName: 'One', email: '', provider: 'GOOGLE', status: 'ACTIVE' },
]
const file: FileItem = {
  id: 'hit',
  name: 'match',
  type: 'FILE',
  mimeType: '',
  size: null,
  modifiedAt: null,
  shortcut: false,
  shortcutTargetId: null,
  nativeDoc: false,
  thumbnailUrl: null,
  previewable: false,
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it.each(['rename', 'trash'] as const)(
  'refreshes search after %s and restores the current folder',
  async (operation) => {
    vi.spyOn(explorerApi, 'listPendingMoves').mockResolvedValue([])
    vi.spyOn(explorerApi, 'listFiles').mockResolvedValue({
      items: [{ ...file, id: 'folder-file' }],
      nextPageToken: '',
    })
    let items = [file]
    vi.spyOn(explorerApi, 'search').mockImplementation(async () => ({
      groups: [
        { accountId: 'other', accountName: 'Other', provider: 'DROPBOX', status: 'ok', items },
      ],
    }))
    vi.spyOn(window, 'prompt').mockReturnValue('match renamed')
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(explorerApi, 'rename').mockImplementation(async () => {
      items = [{ ...file, name: 'match renamed' }]
      return items[0]
    })
    vi.spyOn(explorerApi, 'trash').mockImplementation(async () => {
      items = []
      return { trashed: true }
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { result } = renderHook(() => useExplorer(accounts, (key) => key), {
      wrapper: ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    })
    await waitFor(() => expect(result.current.files[0]?.id).toBe('folder-file'))
    act(() => result.current.setSearchQuery('match'))
    await waitFor(() => expect(result.current.files[0]?.accountId).toBe('other'))
    act(() => {
      const hit = result.current.files[0]
      if (operation === 'rename') result.current.confirmRename(hit)
      else result.current.confirmTrash(hit)
    })
    await waitFor(() =>
      expect(result.current.searchGroups[0]?.items).toEqual(
        operation === 'rename' ? [{ ...file, name: 'match renamed' }] : [],
      ),
    )
    expect(result.current.files.map((item) => item.name)).toEqual(
      operation === 'rename' ? ['match renamed'] : [],
    )
    expect(explorerApi.listFiles).toHaveBeenCalledTimes(1)
    act(() => result.current.setSearchQuery(''))
    await waitFor(() => expect(result.current.files[0]?.id).toBe('folder-file'))
    expect(result.current.searchGroups).toEqual([])
  },
)
