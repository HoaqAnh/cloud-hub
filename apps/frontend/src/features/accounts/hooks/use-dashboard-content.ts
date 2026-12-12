import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import { formatSize } from '@/shared/utils/format'
import type { DashboardContentProps } from '../types'

const providers = [
  {
    id: 'google',
    label: 'accounts.connectGoogle' as const,
  },
  {
    id: 'dropbox',
    label: 'accounts.connectDropbox' as const,
  },
  {
    id: 'onedrive',
    label: 'accounts.connectOneDrive' as const,
  },
]

export function useDashboardContent(props: DashboardContentProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { accounts, quotas, quotaErrors } = props
  const totalUsage = Object.values(quotas).reduce((sum, quota) => sum + quota.usage, 0)
  const rows = accounts.map((account) => {
    const quota = quotas[account.id]
    const quotaError = quotaErrors[account.id]
    const limit = quota?.limit > 0 ? formatSize(quota.limit) : t('accounts.unlimited')
    const status = account.status?.toUpperCase()
    const connected = !status || status === 'CONNECTED' || status === 'ACTIVE'
    return {
      ...account,
      quotaError,
      status: connected ? t('accounts.accountStatus') : account.status,
      statusVariant: connected ? ('success' as const) : status === 'NEEDS_RECONNECT' ? ('warning' as const) : ('destructive' as const),
      usage: quota ? formatSize(quota.usage) + ' / ' + limit : quotaError ? t('common.error') : '—',
      browse: () => props.onBrowse(account),
      disconnect: () => props.onDisconnect(account),
    }
  })
  type Group = { id: string; name: string; accounts: typeof rows; connect?: () => void }
  const groups = new Map<string, Group>()
  for (const { id, label } of providers) {
    groups.set(id, { id, name: t(label), accounts: [], connect: () => props.onConnect(id) })
  }
  for (const row of rows) {
    const provider = row.provider.trim()
    const key = provider.toLowerCase()
    const id = key === 'google_drive' ? 'google' : key
    let group = groups.get(id)
    if (!group) {
      group = { id, name: provider || '—', accounts: [] }
      groups.set(id, group)
    }
    group.accounts.push({ ...row, email: row.email?.trim() || group.name })
  }
  const accountGroups = Array.from(groups.values())

  return {
    accountGroups,
    accountCount: String(accounts.length),
    usedStorage: Object.keys(quotas).length ? formatSize(totalUsage) : '—',
    providerCount: String(accountGroups.filter((group) => group.accounts.length).length),
    openExplorer: () => void navigate({ to: '/explorer' }),
  }
}
