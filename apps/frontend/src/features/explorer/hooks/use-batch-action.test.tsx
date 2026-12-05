// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { explorerApi } from '../api/explorer-api'
import { useBatchAction } from './use-batch-action'
import type { FileEntry } from '../utils/file-entry'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it.each(['move', 'copy'] as const)(
  'retries only unfinished work after a partial %s',
  async (action) => {
    const files = ['one', 'two'].map(
      (id) => ({ key: id, id, accountId: 'source', name: id, isFile: true }) as FileEntry,
    )
    const complete = {
      copiedFile: { id: 'new', name: 'new', type: 'FILE' as const },
      sourceFileId: 'one',
      moved: action === 'move',
    }
    const transfer = vi.spyOn(explorerApi, 'transfer').mockResolvedValueOnce(complete)
    if (action === 'move')
      transfer.mockResolvedValueOnce({ ...complete, moved: false, retryId: 'pending' })
    else transfer.mockRejectedValueOnce(new Error('offline'))
    transfer.mockResolvedValue(complete)
    const retry = vi.spyOn(explorerApi, 'retryMove').mockResolvedValue({ moved: true })
    const client = new QueryClient()
    const { result } = renderHook(
      () =>
        useBatchAction({
          request: { action, files },
          accounts: [
            { id: 'dest', displayName: 'target', provider: 'DROPBOX', email: '', status: 'ACTIVE' },
          ],
          close: vi.fn(),
          refresh: async () => {},
          t: (key) => key,
        }),
      {
        wrapper: ({ children }: PropsWithChildren) => (
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        ),
      },
    )
    act(() => result.current.run())
    await waitFor(() => expect(result.current.batch.rows.two?.status).toBe('failed'))
    act(() => result.current.run())
    await waitFor(() => expect(result.current.finished).toBe(true))
    expect(transfer.mock.calls.filter(([payload]) => payload.sourceFileId === 'one')).toHaveLength(
      1,
    )
    if (action === 'move') {
      expect(retry).toHaveBeenCalledWith('pending')
      expect(transfer).toHaveBeenCalledTimes(2)
    } else expect(transfer).toHaveBeenCalledTimes(3)
  },
)
