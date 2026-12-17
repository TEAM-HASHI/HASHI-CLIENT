import { requestOnboardingPreparation } from '@/features/auth/api/appleOnboarding'
import type { components } from '@/shared/api/generated/openapi'
import { request } from '@/shared/api/request'

const memberPhoneEndpoints = {
  issuePhoneChallenge: 'api/v1/users/me/phone/challenges',
  confirmPhoneChallenge: 'api/v1/users/me/phone/confirm',
} as const

export type PhoneVerificationScope = 'onboarding' | 'member'

const requestPhoneVerification = <TData>(
  scope: PhoneVerificationScope,
  operation: keyof typeof memberPhoneEndpoints,
  body: Record<string, unknown>,
  signal: AbortSignal,
) =>
  scope === 'onboarding'
    ? requestOnboardingPreparation<TData>(operation, body, signal)
    : request<TData>(memberPhoneEndpoints[operation], {
        method: 'post',
        credentials: 'include',
        json: body,
        signal,
      })

export const issuePhoneChallenge = async (
  scope: PhoneVerificationScope,
  phone: string,
  signal: AbortSignal,
) => {
  const data = await requestPhoneVerification<
    components['schemas']['Challenge']
  >(scope, 'issuePhoneChallenge', { phone }, signal)
  if (
    typeof data?.challengeId !== 'string' ||
    !data.challengeId ||
    typeof data.recipient !== 'string' ||
    !/^\+?\d[\d-]{2,18}$/.test(data.recipient) ||
    typeof data.text !== 'string' ||
    !data.text ||
    typeof data.expiresInSeconds !== 'number' ||
    !Number.isSafeInteger(data.expiresInSeconds) ||
    data.expiresInSeconds <= 0
  ) {
    throw new Error('Invalid profile phone challenge')
  }
  return {
    challengeId: data.challengeId,
    recipient: data.recipient.replaceAll('-', ''),
    text: data.text,
    expiresInSeconds: data.expiresInSeconds,
  }
}

export const confirmPhoneChallenge = async (
  scope: PhoneVerificationScope,
  phone: string,
  challengeId: string,
  signal: AbortSignal,
) => {
  const data = await requestPhoneVerification<components['schemas']['Result']>(
    scope,
    'confirmPhoneChallenge',
    { phone, challengeId },
    signal,
  )
  if (typeof data?.verified !== 'boolean') {
    throw new Error('Invalid profile phone verification result')
  }
  return data.verified
}
