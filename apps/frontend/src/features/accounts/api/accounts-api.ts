import { apiRequest } from '../../../shared/api-client'
import type { Account, StorageQuota } from '@cloudhub/contracts'

export const accountsApi = {
  startConnect: (provider: string) =>
    apiRequest<{ authorizationUrl: string }>(`/api/oauth/${provider}/start`, {
      method: 'POST',
      credentials: 'same-origin',
    }),
  list: () => apiRequest<Account[]>('/api/accounts'),
  quota: (accountId: string) =>
    apiRequest<StorageQuota>(`/api/accounts/${accountId}/quota`),
  disconnect: (accountId: string) =>
    apiRequest<{ disconnected: boolean }>(`/api/accounts/${accountId}`, {
      method: 'DELETE',
    }),
}
