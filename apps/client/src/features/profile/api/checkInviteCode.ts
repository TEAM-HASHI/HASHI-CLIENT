import { requestOnboardingPreparation } from '@/features/auth/api/appleOnboarding'

export const checkInviteCode = async (
  inviteCode: string,
  signal: AbortSignal,
): Promise<boolean> => {
  const data = await requestOnboardingPreparation<{ valid?: boolean }>(
    'invite',
    { inviteCode },
    signal,
  )
  if (typeof data?.valid !== 'boolean') {
    throw new Error('Invalid invite code validation response')
  }
  return data.valid
}
