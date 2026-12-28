import { useSyncExternalStore } from 'react'

import {
  getAuthSessionVersion,
  subscribeAuthSession,
} from '@/shared/auth/authSession'

export const useAuthSessionVersion = () =>
  useSyncExternalStore(
    subscribeAuthSession,
    getAuthSessionVersion,
    getAuthSessionVersion,
  )
