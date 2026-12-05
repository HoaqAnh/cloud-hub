// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { accountPreference } from '@/features/accounts/store/account-preference'
import { openPage } from '../../../test/render-route'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('opens the account chosen on Dashboard in Explorer', async () => {
  const { calls, history } = await openPage('/dashboard', ['Personal', 'Work'])
  const browse = await screen.findAllByRole('button', { name: 'Files' })
  fireEvent.click(browse[1])
  await waitFor(() => expect(history.location.pathname).toBe('/explorer'))
  const choice = await screen.findByRole('combobox', { name: 'Select a storage account' })
  await waitFor(() => expect(choice.textContent).toContain('Google Drive'))
  expect(calls.mock.calls.some(([url]) => url.startsWith('/api/accounts/Work/files?'))).toBe(true)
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
    if (url === '/api/transfers')
      return Response.json({ copiedFile: file, moved: false, sourceFileId: file.id })
  })
  const input = await screen.findByRole('textbox', { name: 'Search files and folders' })
  fireEvent.change(input, { target: { value: 'Report' } })
  fireEvent.click(await screen.findByRole('button', { name: 'Copy Report.pdf' }))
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
