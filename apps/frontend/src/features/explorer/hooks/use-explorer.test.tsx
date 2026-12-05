// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Account, FileItem } from '@cloudhub/contracts'
import { explorerApi } from '../api/explorer-api'
import { useExplorerContent } from './use-explorer-content'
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

it('uploads into the open folder and copies the selected file to the chosen destination', async () => {
  const other = { ...accounts[0], id: 'other' }
  const folder: FileItem = { ...file, id: 'folder', type: 'FOLDER' }
  vi.spyOn(explorerApi, 'listPendingMoves').mockResolvedValue([])
  vi.spyOn(explorerApi, 'listFiles').mockImplementation(async (_, parent) => ({
    items: [parent ? file : folder],
    nextPageToken: '',
  }))
  vi.spyOn(explorerApi, 'upload').mockResolvedValue(undefined)
  vi.spyOn(explorerApi, 'transfer').mockResolvedValue({
    copiedFile: file,
    moved: false,
    sourceFileId: file.id,
  })
  const client = new QueryClient()
  const { result } = renderHook(() => useExplorer([...accounts, other], (key) => key), {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  await waitFor(() => expect(result.current.files[0]).toEqual(folder))
  act(() => result.current.navigateFolder(folder))
  await waitFor(() => expect(result.current.files[0]).toEqual(file))
  const upload = new File(['content'], 'upload.txt')
  await act(() => result.current.uploadFile(upload))
  expect(explorerApi.upload).toHaveBeenCalledWith('one', 'folder', upload, expect.any(Function))
  act(() => result.current.openTransfer(file, 'COPY'))
  expect(result.current.transferDestinationAccount).toBe('other')
  await act(() => result.current.transferFile('target-folder'))
  expect(explorerApi.transfer).toHaveBeenCalledWith({
    sourceAccountId: 'one',
    sourceFileId: file.id,
    destinationAccountId: 'other',
    destinationFolderId: 'target-folder',
    mode: 'COPY',
  })
  expect(result.current.transferTarget).toBeNull()
})

it('combines paginated roots and opens a folder in its source account', async () => {
  const connected: Account[] = [...accounts, { ...accounts[0], id: 'two', provider: 'DROPBOX' }]
  vi.spyOn(explorerApi, 'listPendingMoves').mockResolvedValue([])
  const list = vi.spyOn(explorerApi, 'listFiles').mockImplementation(async (id, folder, token) => ({
    items: folder ? [] : [{ ...file, type: 'FOLDER', id: token || file.id, name: token || id }],
    nextPageToken: id === 'two' && !folder && !token ? 'extra' : '',
  }))
  const client = new QueryClient()
  const { result } = renderHook(() => useExplorerContent(connected, (key) => key), {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  act(() => result.current.chooseProvider('all'))
  await waitFor(() => expect(result.current.files).toHaveLength(2))
  act(() => result.current.loadMore())
  await waitFor(() =>
    expect(result.current.files.map((item) => item.name)).toEqual(['extra', 'one', 'two']),
  )
  act(() => result.current.files[2].open())
  await waitFor(() => expect(list).toHaveBeenCalledWith('two', file.id, '', 'all', 'name'))
})

it('keeps the original upload destination after navigation and reports each file independently', async () => {
  const folder = { ...file, id: 'folder', type: 'FOLDER' as const }
  vi.spyOn(explorerApi, 'listPendingMoves').mockResolvedValue([])
  vi.spyOn(explorerApi, 'listFiles').mockResolvedValue({ items: [folder], nextPageToken: '' })
  let release: () => void = () => {}
  const upload = vi
    .spyOn(explorerApi, 'upload')
    .mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )
    .mockRejectedValueOnce(new Error('quota'))
    .mockResolvedValueOnce(undefined)
  const client = new QueryClient()
  const { result } = renderHook(() => useExplorer(accounts, (key) => key), {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  await waitFor(() => expect(result.current.files).toHaveLength(1))
  act(() => result.current.navigateFolder(folder))
  const files = ['first', 'second', 'third'].map((name) => new File(['data'], name))
  let pending: Promise<void>
  act(() => {
    pending = result.current.uploadFiles(files)
  })
  act(() => result.current.navigateBreadcrumb(0))
  await act(async () => {
    release()
    await pending
  })
  expect(upload.mock.calls.map(([account, parent, item]) => [account, parent, item.name])).toEqual(
    files.map((item) => ['one', 'folder', item.name]),
  )
  expect(
    result.current.uploadItems.map((item) => result.current.uploadRows[item.key].status),
  ).toEqual(['done', 'failed', 'done'])
})
