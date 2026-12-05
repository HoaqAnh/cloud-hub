import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { accountsApi } from '../api/accounts-api'
import { useDashboardAccounts } from './use-accounts'
import type { Account } from '@cloudhub/contracts'
import { useLocale } from '@/shared/hooks/use-locale'

import { useSelectAccount } from './use-account-selection'

export function useDashboard() {
  const { t } = useLocale()
  const selectAccount = useSelectAccount()
  const navigate = useNavigate()
  const state = useDashboardAccounts()
  const search = useRouterState({ select: (router) => router.location.searchStr })
  const cancelled = new URLSearchParams(search).get('oauth') === 'cancelled'
  const connect = useMutation({
    mutationFn: accountsApi.startConnect,
    onSuccess: ({ authorizationUrl }) => window.location.assign(authorizationUrl),
  })

  function disconnect(account: Account) {
    if (
      window.confirm(`${t('disconnectConfirm')} ${account.displayName} ${t('removeLocalTokens')}`)
    ) {
      state.disconnect(account.id)
    }
  }

  function browse(account: Account) {
    selectAccount(account.id)
    void navigate({ to: '/explorer' })
  }

  return {
    ...state,
    t,
    connecting: connect.isPending,
    onConnect: connect.mutate,
    onRefresh: () => void state.refetch(),
    onBrowse: browse,
    onDisconnect: disconnect,
    error:
      state.error ??
      state.disconnectError ??
      connect.error ??
      (cancelled ? new Error(t('storageConnectCancelled')) : null),
  }
}
