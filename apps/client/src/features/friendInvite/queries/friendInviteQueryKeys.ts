import { getAuthSessionVersion } from '@/shared/auth/authSession'

export const friendInviteQueryKeys = {
  all: ['friendInvite'] as const,
  myInvite: (sessionVersion = getAuthSessionVersion()) =>
    [...friendInviteQueryKeys.all, sessionVersion, 'myInvite'] as const,
}
