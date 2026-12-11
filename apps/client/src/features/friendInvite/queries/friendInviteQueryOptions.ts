import { queryOptions } from '@tanstack/react-query'

import { getAuthSessionVersion } from '@/shared/auth/authSession'

import { getMyInvite } from '@/features/friendInvite/api/getMyInvite'
import { friendInviteQueryKeys } from '@/features/friendInvite/queries/friendInviteQueryKeys'

export const myInviteQueryOptions = (
  sessionVersion = getAuthSessionVersion(),
) =>
  queryOptions({
    queryFn: getMyInvite,
    queryKey: friendInviteQueryKeys.myInvite(sessionVersion),
  })
