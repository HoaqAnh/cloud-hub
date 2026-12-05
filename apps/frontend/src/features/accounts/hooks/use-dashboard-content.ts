import { useNavigate } from '@tanstack/react-router'
import { Cloud } from 'lucide-react'
import { formatSize, providerLabel } from '@/shared/utils/format'
import type { DashboardContentProps } from '../types'

const providers = [
  { id: 'google', label: 'connectGoogle' as const, color: 'bg-blue-50 text-blue-600', icon: Cloud },
  { id: 'dropbox', label: 'connectDropbox' as const, color: 'bg-sky-50 text-sky-600', icon: Cloud },
  {
    id: 'onedrive',
    label: 'connectOneDrive' as const,
    color: 'bg-indigo-50 text-indigo-600',
    icon: Cloud,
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
      return {
        ...account,
        quotaError,
        status:
          account.status && !['CONNECTED', 'ACTIVE'].includes(account.status.toUpperCase())
            ? account.status
            : t('accountStatus'),
        email: account.email || providerLabel(account.provider),
        usage: quota ? formatSize(quota.usage) + ' / ' + limit : quotaError ? t('error') : '—',
        percentage: quota?.limit ? Math.min(100, (quota.usage / quota.limit) * 100) : 0,
        browse: () => props.onBrowse(account),
        disconnect: () => props.onDisconnect(account),
      }
    }),
  }
}
