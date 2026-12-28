import { useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

import {
  getAuthSessionVersion,
  subscribeAuthSession,
} from '@/shared/auth/authSession'

import { myInviteQueryOptions } from '@/features/friendInvite/queries/friendInviteQueryOptions'

export const useMyInviteQuery = () => {
  const sessionVersion = useSyncExternalStore(
    subscribeAuthSession,
    getAuthSessionVersion,
    getAuthSessionVersion,
  )

  return useQuery(myInviteQueryOptions(sessionVersion))
}
