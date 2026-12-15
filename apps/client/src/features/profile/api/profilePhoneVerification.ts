import type { components } from '@/shared/api/generated/openapi'
import { request } from '@/shared/api/request'

const PHONE_PATH = {
  onboarding: 'api/v1/users/onboarding/phone',
  member: 'api/v1/users/me/phone',
} as const

export type PhoneVerificationScope = keyof typeof PHONE_PATH

export const issuePhoneChallenge = async (
  scope: PhoneVerificationScope,
  phone: string,
  signal: AbortSignal,
) => {
  const data = await request<components['schemas']['Challenge']>(
    `${PHONE_PATH[scope]}/challenges`,
    { method: 'post', credentials: 'include', json: { phone }, signal },
  )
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
  const data = await request<components['schemas']['Result']>(
    `${PHONE_PATH[scope]}/confirm`,
    {
      method: 'post',
      credentials: 'include',
      json: { phone, challengeId },
      signal,
    },
  )
  if (typeof data?.verified !== 'boolean') {
    throw new Error('Invalid profile phone verification result')
  }
  return data.verified
}
