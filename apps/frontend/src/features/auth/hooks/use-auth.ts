import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi } from '../api/auth-api'
import { onSessionEnd } from '../api/web-session'

export const authQueryKey = ['auth'] as const

export function useAuth() {
  const queryClient = useQueryClient()
  const authQuery = useQuery({
    queryKey: authQueryKey,
    queryFn: authApi.me,
    retry: false,
    refetchOnWindowFocus: false,
  })

  useEffect(
    () =>
      onSessionEnd(() => {
        queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== authQueryKey[0] })
        queryClient.setQueryData(authQueryKey, { authenticated: false })
      }),
    [queryClient],
  )

  const logoutMutation = useMutation({ mutationFn: authApi.logout })

  return {
    user: authQuery.data,
    isLoading: authQuery.isLoading,
    error: authQuery.error,
    retry: authQuery.refetch,
    logout: logoutMutation.mutate,
    logoutError: logoutMutation.error,
    isLoggingOut: logoutMutation.isPending,
  }
}
