import { createStore } from 'zustand/vanilla'

interface AccountPreference {
  selectedId: string | null
  select: (id: string) => void
}

const storageKey = 'cloudhub:selected-account'

export function createAccountPreference(storage?: Storage) {
  return createStore<AccountPreference>()((set) => ({
    selectedId: storage?.getItem(storageKey) ?? null,
    select(id) {
      storage?.setItem(storageKey, id)
      set({ selectedId: id })
    },
  }))
}

export const accountPreference = createAccountPreference(globalThis.window?.localStorage)
