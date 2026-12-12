import type { Account, StorageQuota } from '@cloudhub/contracts'

export interface DashboardContentProps {
  accounts: Account[]
  quotas: Record<string, StorageQuota>
  quotaErrors: Record<string, string>
  isLoading: boolean
  error: Error | null
  connecting: boolean
  onRefresh: () => void
  onConnect: (provider: string) => void
  onDisconnect: (account: Account) => void
  onBrowse: (account: Account) => void
}
