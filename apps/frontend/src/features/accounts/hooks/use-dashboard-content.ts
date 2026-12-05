import { useNavigate } from '@tanstack/react-router'
import { Cloud } from 'lucide-react'
import { formatSize, providerLabel } from '@/shared/utils/format'
import type { DashboardContentProps } from '../types'

const providers = [
  {
    id: 'google',
    label: 'connectGoogle' as const,
    icon: Cloud,
    tint: 'bg-peach-surface text-peach-foreground',
  },
  {
    id: 'dropbox',
    label: 'connectDropbox' as const,
    icon: Cloud,
    tint: 'bg-brand-surface text-brand-surface-foreground',
  },
  {
    id: 'onedrive',
    label: 'connectOneDrive' as const,
    icon: Cloud,
    tint: 'bg-lavender-surface text-lavender-foreground',
  },
]

export function useDashboardContent(props: DashboardContentProps) {
  const navigate = useNavigate()
  const { accounts, quotas, quotaErrors, t } = props
  const totalUsage = Object.values(quotas).reduce((sum, quota) => sum + quota.usage, 0)
  return {
    accountCount: String(accounts.length),
    usedStorage: Object.keys(quotas).length ? formatSize(totalUsage) : '—',
    providerCount: String(new Set(accounts.map((account) => account.provider)).size),
    openExplorer: () => void navigate({ to: '/explorer' }),
    showProviders: () =>
      document.getElementById('providers')?.scrollIntoView({ behavior: 'smooth' }),
    providers: providers.map((provider) => ({
      ...provider,
      connect: () => props.onConnect(provider.id),
    })),
    accounts: accounts.map((account) => {
      const quota = quotas[account.id]
      const quotaError = quotaErrors[account.id]
      const limit = quota?.limit > 0 ? formatSize(quota.limit) : t('unlimited')
      const status = account.status?.toUpperCase()
      const connected = !status || status === 'CONNECTED' || status === 'ACTIVE'
      return {
        ...account,
        quotaError,
        status: connected ? t('accountStatus') : account.status,
        statusVariant: connected
          ? ('success' as const)
          : status === 'NEEDS_RECONNECT'
            ? ('warning' as const)
            : ('destructive' as const),
        email: account.email || providerLabel(account.provider),
        usage: quota ? formatSize(quota.usage) + ' / ' + limit : quotaError ? t('error') : '—',
        percentage: quota?.limit ? Math.min(100, (quota.usage / quota.limit) * 100) : 0,
        browse: () => props.onBrowse(account),
        disconnect: () => props.onDisconnect(account),
      }
    }),
  }
}
