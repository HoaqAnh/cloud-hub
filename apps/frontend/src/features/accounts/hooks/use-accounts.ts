import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import type { StorageQuota } from '@cloudhub/contracts'
import { accountsApi } from '../api/accounts-api'

export const accountsQueryKey = ['accounts'] as const

export function useAccounts() {
  const query = useQuery({ queryKey: accountsQueryKey, queryFn: accountsApi.list })
  return { accounts: query.data ?? [], isLoading: query.isLoading, error: query.error }
}

export function useDashboardAccounts() {
  const list = useAccounts()
  const queryClient = useQueryClient()
  const results = useQueries({
    queries: list.accounts.map(({ id }) => ({
      queryKey: ['quota', id],
      queryFn: () => accountsApi.quota(id),
    })),
  })
  const quotas: Record<string, StorageQuota> = {}
  const quotaErrors: Record<string, string> = {}
  results.forEach((result, index) => {
    const id = list.accounts[index].id
    if (result.data) quotas[id] = result.data
    if (result.error) quotaErrors[id] = result.error.message
  })
  const disconnectMutation = useMutation({
    mutationFn: accountsApi.disconnect,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountsQueryKey }),
  })

  return {
    ...list,
    quotas,
    quotaErrors,
    refetch: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: accountsQueryKey }),
        queryClient.invalidateQueries({ queryKey: ['quota'] }),
      ]),
    disconnect: disconnectMutation.mutate,
    disconnectError: disconnectMutation.error,
  }
}
