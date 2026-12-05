import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { accountsApi } from '../api/accounts-api'
import type { Account } from '@cloudhub/contracts'
import type { Translate } from '@cloudhub/i18n'
import { DashboardPage } from './dashboard-page'
import { useDashboardAccounts } from '../hooks/use-accounts'

interface DashboardRouteProps {
  t: Translate
}

export function DashboardRoute({ t }: DashboardRouteProps) {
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
    window.localStorage.setItem('cloudhub:selected-account', account.id)
    void navigate({ to: '/explorer' })
  }

  return (
    <DashboardPage
      accounts={state.accounts}
      quotas={state.quotas}
      quotaErrors={state.quotaErrors}
      isLoading={state.isLoading}
      error={
        state.error ??
        state.disconnectError ??
        connect.error ??
        (cancelled ? new Error(t('storageConnectCancelled')) : null)
      }
      connecting={connect.isPending}
      onConnect={connect.mutate}
      t={t}
      onRefresh={() => void state.refetch()}
      onDisconnect={disconnect}
      onBrowse={browse}
    />
  )
}
