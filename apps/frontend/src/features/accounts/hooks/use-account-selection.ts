import { useEffect } from 'react'
import { useStore } from 'zustand'
import type { Account } from '@cloudhub/contracts'
import { accountPreference } from '../store/account-preference'

export function useSelectAccount() {
  return useStore(accountPreference, (state) => state.select)
}

export function useAccountSelection(accounts: Account[]) {
  const selectedId = useStore(accountPreference, (state) => state.selectedId)
  const select = useSelectAccount()
  const selectedAccount =
    accounts.find((account) => account.id === selectedId) ?? accounts[0] ?? null
  const activeAccountId = selectedAccount?.id ?? null
  useEffect(() => {
    if (activeAccountId && activeAccountId !== selectedId) select(activeAccountId)
  }, [activeAccountId, selectedId, select])
  return { activeAccountId, selectedAccount, select }
}
