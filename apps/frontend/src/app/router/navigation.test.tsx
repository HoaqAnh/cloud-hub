// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, expectTypeOf, it, vi } from 'vitest'
import type { DashboardContentProps, useDashboard } from '@/features/accounts'
import { accountPreference } from '@/features/accounts/store/account-preference'
import { openPage } from '../../../test/render-route'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('exposes the refresh callback to dashboard callers', () => {
  expectTypeOf<DashboardContentProps['onRefresh']>().toEqualTypeOf<() => void>()
  expectTypeOf<ReturnType<typeof useDashboard>>().toExtend<DashboardContentProps>()
})

it('updates the mounted dashboard when the account menu language changes', async () => {
  await openPage('/dashboard', [])
  await screen.findByRole('heading', { name: 'Overview' })
  fireEvent.keyDown(screen.getByRole('button', { name: /Account menu/ }), { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Tiếng Việt' }))
  try {
    await screen.findByRole('heading', { name: 'Tổng quan' })
    expect(document.documentElement.lang).toBe('vi')
    expect(localStorage.getItem('cloudhub:locale')).toBe('vi')
  } finally {
    localStorage.removeItem('cloudhub:locale')
  }
})

it('keeps unknown providers visible and uses the group name for missing emails', async () => {
  await openPage('/dashboard', [], (url) => {
    if (url === '/api/accounts')
      return Response.json([
        { id: 'a', provider: 'Box', displayName: 'Personal', email: 'box@example.com', status: 'ACTIVE' },
        { id: 'b', provider: 'BOX', displayName: 'Work', email: '', status: 'ACTIVE' },
        { id: 'c', provider: 'google_drive', displayName: 'Cloud', email: '', status: 'ACTIVE' },
      ])
  })
  const box = within(await screen.findByRole('region', { name: 'Box' }))
  const rows = box.getAllByRole('listitem')
  expect(rows).toHaveLength(2)
  expect(within(rows[0]).getByText('box@example.com')).toBeTruthy()
  expect(within(rows[1]).getByText('Box')).toBeTruthy()
  expect(box.queryByRole('button', { name: 'Connect Box' })).toBeNull()
  const google = within(screen.getByRole('region', { name: 'Google Drive' }))
  expect(within(google.getByRole('listitem')).getByText('Google Drive')).toBeTruthy()
  expect(google.getByRole('button', { name: 'Connect Google Drive' })).toBeTruthy()
})

it('opens the account chosen on Dashboard in Explorer', async () => {
  const { calls, history } = await openPage('/dashboard', ['Personal', 'Work'])
  const browse = await screen.findAllByRole('button', { name: 'Files' })
  fireEvent.click(browse[1])
  await waitFor(() => expect(history.location.pathname).toBe('/explorer'))
  const choice = await screen.findByRole('combobox', { name: 'Select a storage account' })
  await waitFor(() => expect(choice.textContent).toContain('Google Drive'))
  expect(calls.mock.calls.some(([url]) => url.startsWith('/api/accounts/Work/files?'))).toBe(true)
  fireEvent.click(screen.getByRole('link', { name: 'CloudHub' }))
  await screen.findByRole('heading', { name: 'Overview' })
  expect(history.location.pathname).toBe('/dashboard')
})

it('uses the first available account on a direct Explorer visit after a disconnect', async () => {
  accountPreference.getState().select('Disconnected')
  const { calls } = await openPage('/explorer', ['Remaining'])
  const choice = await screen.findByRole('combobox', { name: 'Select a storage account' })
  await waitFor(() => expect(choice.textContent).toContain('Google Drive'))
  expect(localStorage.getItem('cloudhub:selected-account')).toBe('Remaining')
  expect(calls.mock.calls.some(([url]) => url.endsWith('/quota'))).toBe(false)
})

it('copies a cross-account search result from Explorer', async () => {
  const file = {
    id: 'report',
    name: 'Report.pdf',
    type: 'FILE',
    mimeType: 'application/pdf',
    size: 10,
    modifiedAt: null,
    nativeDoc: false,
    shortcut: false,
    thumbnailUrl: null,
    previewable: true,
  }
  const { calls } = await openPage('/explorer', ['Personal', 'Work'], (url) => {
    if (url.startsWith('/api/search?')) {
      const params = new URL(url, window.location.origin).searchParams
      return Response.json({
        groups: [
          {
            accountId: 'Work',
            accountName: 'Work',
            provider: 'GOOGLE',
            status: 'ok',
            items: params.get('q') === 'Report' ? [file] : [],
          },
        ],
      })
    }
    if (url === '/api/transfers') return Response.json({ copiedFile: file, moved: false, sourceFileId: file.id })
  })
  const input = await screen.findByRole('textbox', { name: 'Search files and folders' })
  fireEvent.change(input, { target: { value: 'Report' } })
  fireEvent.keyDown(await screen.findByRole('button', { name: 'Actions for Report.pdf' }), { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Copy' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Copy' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const request = calls.mock.calls.find(([url]) => url === '/api/transfers')?.[1]
  expect(request?.method).toBe('POST')
  expect(JSON.parse(String(request?.body))).toEqual({
    sourceAccountId: 'Work',
    sourceFileId: 'report',
    destinationAccountId: 'Personal',
    destinationFolderId: null,
    mode: 'COPY',
  })
})

it('previews images and PDFs in Explorer and releases the PDF when closed', async () => {
  const files = [
    { id: 'photo', name: 'Photo.png', type: 'FILE', iconKind: 'image' },
    { id: 'pdf', name: 'Report.PDF', type: 'FILE' },
  ]
  const revoke = vi.fn()
  class PreviewURL extends URL {
    static createObjectURL = vi.fn(() => 'blob:test-pdf')
    static revokeObjectURL = revoke
  }
  vi.stubGlobal('URL', PreviewURL)
  await openPage('/explorer', ['Personal'], (url) => {
    if (url.includes('/files?')) return Response.json({ items: files, nextPageToken: '' })
    if (url.endsWith('/photo/stream?inline=true')) return Response.json({ url: '/stream/photo' })
    if (url.endsWith('/pdf/stream?inline=true')) return Response.json({ url: '/stream/pdf' })
    if (url === '/stream/pdf') return new Response('%PDF-1.4')
  })
  fireEvent.doubleClick(await screen.findByRole('button', { name: 'Photo.png' }))
  const image = await screen.findByRole('img', { name: 'Photo.png' })
  expect(image.getAttribute('src')).toBe('/stream/photo')
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  fireEvent.keyDown(await screen.findByRole('button', { name: 'Report.PDF' }), { key: 'Enter' })
  const frame = await within(await screen.findByRole('dialog')).findByTitle('Report.PDF')
  expect(frame.getAttribute('src')).toBe('blob:test-pdf#toolbar=0')
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(revoke).toHaveBeenCalledWith('blob:test-pdf')
})

it('keeps the loaded grid thumbnail visible until the full image loads', async () => {
  const photo = {
    id: 'photo',
    name: 'Photo.png',
    type: 'FILE',
    iconKind: 'image',
    hasThumbnail: true,
  }
  class ThumbnailURL extends URL {
    static createObjectURL = vi.fn(() => 'blob:thumbnail')
    static revokeObjectURL = vi.fn()
  }
  vi.stubGlobal('URL', ThumbnailURL)
  const { calls } = await openPage('/explorer', ['Personal'], (url) => {
    if (url.includes('/files?')) return Response.json({ items: [photo], nextPageToken: '' })
    if (url.endsWith('/thumbnail')) return new Response('thumbnail')
    if (url.endsWith('/stream?inline=true')) return Response.json({ url: '/stream/photo' })
  })
  fireEvent.click(await screen.findByRole('button', { name: 'Grid view' }))
  await waitFor(() => expect(document.querySelector('img[src="blob:thumbnail"]')).toBeTruthy())
  const thumbnail = document.querySelector('img[src="blob:thumbnail"]')!
  Object.defineProperties(thumbnail, {
    naturalWidth: { value: 120 },
    naturalHeight: { value: 160 },
  })
  fireEvent.load(thumbnail)
  const card = screen.getByRole('button', { name: 'Photo.png' })
  fireEvent.click(card)
  expect(card.getAttribute('aria-pressed')).toBe('true')
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.doubleClick(card)
  const dialog = await screen.findByRole('dialog')
  const image = await screen.findByRole('img', { name: 'Photo.png' })
  const frame = image.parentElement!
  const aspectRatio = frame.style.aspectRatio
  expect(parseFloat(aspectRatio)).toBe(0.75)
  expect(frame.contains(dialog.querySelector('img[src="blob:thumbnail"]'))).toBe(true)
  expect(dialog.querySelector('img[src="blob:thumbnail"]')).toBeTruthy()
  expect(dialog.querySelector('[role="status"]')?.textContent).toBe('Loading')
  fireEvent.load(image)
  expect(image.parentElement).toBe(frame)
  expect(frame.style.aspectRatio).toBe(aspectRatio)
  expect(dialog.querySelector('[role="status"]')).toBeNull()
  expect(dialog.querySelector('img[src="blob:thumbnail"]')).toBeNull()
  expect(calls.mock.calls.filter(([url]) => url.endsWith('/thumbnail'))).toHaveLength(1)
})

it('restores the same preview after fullscreen and full-window viewing', async () => {
  let activeElement: Element | null = null
  Object.defineProperties(document, {
    fullscreenEnabled: { configurable: true, value: true },
    fullscreenElement: { configurable: true, get: () => activeElement },
  })
  try {
    const { calls } = await openPage('/explorer', ['Personal'], (url) => {
      if (url.includes('/files?'))
        return Response.json({
          items: [{ id: 'photo', name: 'Photo.png', type: 'FILE', iconKind: 'image' }],
          nextPageToken: '',
        })
      if (url.endsWith('/stream?inline=true')) return Response.json({ url: '/stream/photo' })
    })
    fireEvent.doubleClick(await screen.findByRole('button', { name: 'Photo.png' }))
    const dialog = await screen.findByRole('dialog')
    const image = await screen.findByRole('img', { name: 'Photo.png' })
    const host = dialog.closest<HTMLDivElement>('.preview-host')!
    host.requestFullscreen = vi.fn(async () => {
      activeElement = host
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    document.exitFullscreen = vi.fn(async () => {
      activeElement = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    fireEvent.keyDown(dialog, { key: 'w', ctrlKey: true })
    expect(dialog.dataset.expanded).toBe('false')
    fireEvent.keyDown(dialog, { key: 'w' })
    fireEvent.keyDown(dialog, { key: 'w', repeat: true })
    expect(dialog.dataset.expanded).toBe('true')
    fireEvent.keyDown(dialog, { key: 'f' })
    expect(document.fullscreenElement).toBe(dialog.parentElement)
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Exit fullscreen' }), { key: 'f' })
    expect(document.exitFullscreen).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Restore preview size' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Photo.png' })).toBe(image)
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.mock.calls.filter(([url]) => url.endsWith('/stream?inline=true'))).toHaveLength(1)
  } finally {
    Reflect.deleteProperty(document, 'fullscreenEnabled')
    Reflect.deleteProperty(document, 'fullscreenElement')
    Reflect.deleteProperty(document, 'exitFullscreen')
  }
})

it.each(['List view', 'Grid view'])('keeps selection independent of menus and restores focus after Escape in %s', async (view) => {
  await openPage('/explorer', ['Personal'], (url) => {
    if (url === '/api/accounts') return Response.json([{ id: 'Personal', provider: 'GOOGLE', displayName: 'Personal', capabilities: { trash: false } }])
    if (url.includes('/files?'))
      return Response.json({
        items: [
          { id: 'photo', name: 'Photo.png', type: 'FILE', iconKind: 'image' },
          { id: 'folder', name: 'Photos', type: 'FOLDER' },
        ],
        nextPageToken: '',
      })
    if (url.endsWith('/photo/stream?inline=true')) return Response.json({ url: '/stream/photo' })
  })
  fireEvent.click(await screen.findByRole('button', { name: view }))
  const folder = await screen.findByRole('button', { name: 'Photos' })
  const photo = screen.getByRole('button', { name: 'Photo.png' })
  const trigger = screen.getByRole('button', { name: 'Actions for Photo.png' })
  fireEvent.click(folder)
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: view === 'List view' ? 'Grid view' : 'List view' }))
  expect(screen.getByRole('button', { name: 'Photos' }).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: view }))
  const expected = ['Preview', 'Download', 'Copy', 'Move', 'Rename', 'Move to trash']
  for (const source of [photo, trigger]) {
    if (source === photo) fireEvent.contextMenu(source, { clientX: 40, clientY: 70 })
    else fireEvent.keyDown(source, { key: 'Enter' })
    const menu = await screen.findByRole('menu')
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(expected)
    expect(screen.getByRole('menuitem', { name: 'Move' }).getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByRole('menuitem', { name: 'Move to trash' }).getAttribute('aria-disabled')).toBe('true')
    fireEvent.keyDown(menu, { key: 'Escape' })
    await waitFor(() => expect(document.activeElement).toBe(source))
    expect(screen.queryByRole('menu')).toBeNull()
    expect(photo.getAttribute('aria-pressed')).toBe('false')
    expect(folder.getAttribute('aria-pressed')).toBe('true')
  }
  fireEvent.contextMenu(folder)
  expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Open', 'Rename', 'Move to trash'])
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
  await waitFor(() => expect(document.activeElement).toBe(folder))
  fireEvent.keyDown(trigger, { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Preview' }))
  expect(await screen.findByRole('img', { name: 'Photo.png' })).toBeDefined()
})
