import { useSyncExternalStore } from 'react'
import {
  getAuthSessionVersion,
  subscribeAuthSession,
} from '@/shared/auth/authSession'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'

export const useNotificationSession = () => {
  const version = useSyncExternalStore(
    subscribeAuthSession,
    getAuthSessionVersion,
    getAuthSessionVersion,
  )
  const { isAuthenticated } = useAuthStatus()
  return { version, isAuthenticated }
}
