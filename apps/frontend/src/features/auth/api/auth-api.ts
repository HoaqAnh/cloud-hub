import { ApiError } from '@cloudhub/api-client'
import type { AuthUser } from '@cloudhub/contracts'
import { apiRequest } from '../../../shared/api-client'
import { logoutWebSession } from './web-session'

export const authApi = {
  me: async (): Promise<AuthUser> => {
    try {
      return await apiRequest<AuthUser>('/api/auth/me')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return { authenticated: false }
      throw error
    }
  },
  logout: logoutWebSession,
}
