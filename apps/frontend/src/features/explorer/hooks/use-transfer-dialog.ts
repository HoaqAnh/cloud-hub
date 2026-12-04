import type { TransferDialogProps } from '../types'
import { providerLabel } from '@/shared/utils/format'

export function useTransferDialog({ accounts, target, onOpenChange, t }: TransferDialogProps) {
  const destinations = accounts
    .filter(
      (account) => account.id !== target?.sourceAccountId && account.capabilities?.upload !== false,
    )
    .map((account) => ({ ...account, providerLabel: providerLabel(account.provider) }))
  return { destinations, cancel: () => onOpenChange(false), filesLabel: t('files').toLowerCase() }
}
