import type { Account } from '@cloudhub/contracts'
import type { FileEntry } from './file-entry'

export function transferDestinations(
  files: FileEntry[],
  accounts: Account[],
  mode: 'move' | 'copy',
) {
  if (
    !files.length ||
    files.some(
      (file) =>
        !file.accountId ||
        !file.isFile ||
        file.capabilities?.download === false ||
        (mode === 'move' && file.capabilities?.trash === false),
    )
  )
    return []
  const sources = new Set(files.map((file) => file.accountId))
  return accounts.filter(
    (account) => !sources.has(account.id) && account.capabilities?.upload !== false,
  )
}
