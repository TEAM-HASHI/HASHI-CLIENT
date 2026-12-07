import { request } from '@/shared/api/request'

export const checkInviteCode = async (
  inviteCode: string,
  signal: AbortSignal,
): Promise<boolean> => {
  const data = await request<{ valid?: boolean }>(
    'api/v1/users/onboarding/invite-code/validate',
    {
      method: 'post',
      json: { inviteCode },
      credentials: 'include',
      signal,
    },
  )
  if (typeof data?.valid !== 'boolean') {
    throw new Error('Invalid invite code validation response')
  }
  return data.valid
}
