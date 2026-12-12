import type { AuthUser } from '@cloudhub/contracts'

export function useAppLayout(user: AuthUser) {
  const username = user.username || 'CloudHub user'
  return {
    username,
    initials: username.slice(0, 2).toUpperCase(),
  }
}
