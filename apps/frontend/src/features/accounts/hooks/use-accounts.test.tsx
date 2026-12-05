// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { accountsApi } from '../api/accounts-api'
import { useAccounts, useDashboardAccounts } from './use-accounts'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('shares account data with Explorer and loads quotas independently on Dashboard', async () => {
  const accounts = ['slow', 'ready', 'error'].map((id) => ({
    id,
    provider: 'GOOGLE',
    displayName: id,
    email: '',
    status: 'ACTIVE',
  }))
  const quota = { usage: 3, limit: 10, usageInDrive: 3, usageInTrash: 0 }
  vi.spyOn(accountsApi, 'list').mockResolvedValue(accounts)
  vi.spyOn(accountsApi, 'quota').mockImplementation(async (id) => {
    if (id === 'slow') return new Promise(() => {})
    if (id === 'error') throw new Error('Unavailable')
    return quota
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const explorer = renderHook(useAccounts, { wrapper })
  await waitFor(() => expect(explorer.result.current.accounts).toEqual(accounts))
  expect(accountsApi.quota).not.toHaveBeenCalled()
  const dashboard = renderHook(useDashboardAccounts, { wrapper })
  expect(dashboard.result.current.accounts).toEqual(accounts)
  await waitFor(() => expect(dashboard.result.current.quotas).toEqual({ ready: quota }))
  expect(dashboard.result.current.quotaErrors).toEqual({ error: 'Unavailable' })
  expect(accountsApi.list).toHaveBeenCalledTimes(1)
})
