import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import { accountsApi, DashboardContent, useDashboardAccounts } from '@/features/accounts'
import type { Account } from '@cloudhub/contracts'
import { useLocale } from '@/shared/hooks/use-locale'

export default function DashboardPage() {
  const { t } = useLocale()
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
    <DashboardContent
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
