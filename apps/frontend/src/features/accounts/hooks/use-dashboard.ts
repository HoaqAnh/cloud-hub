import { useTranslation } from 'react-i18next'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { accountsApi } from '../api/accounts-api'
import { useDashboardAccounts } from './use-accounts'
import type { Account } from '@cloudhub/contracts'

import { useSelectAccount } from './use-account-selection'

export function useDashboard() {
  const { t } = useTranslation()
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
    if (window.confirm(`${t('accounts.disconnectConfirm')} ${account.displayName} ${t('accounts.removeLocalTokens')}`)) {
      state.disconnect(account.id)
    }
  }

  function browse(account: Account) {
    selectAccount(account.id)
    void navigate({ to: '/explorer' })
  }

  return {
    ...state,
    connecting: connect.isPending,
    onRefresh: () => void state.refetch(),
    onConnect: connect.mutate,
    onBrowse: browse,
    onDisconnect: disconnect,
    error: state.error ?? state.disconnectError ?? connect.error ?? (cancelled ? new Error(t('accounts.storageConnectCancelled')) : null),
  }
}
