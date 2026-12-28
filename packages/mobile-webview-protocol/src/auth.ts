export const APPLE_AUTH_USER_AGENT = 'HASHIAppleAuth/1'
export const APP_SESSION_HANDOFF_USER_AGENT = 'HASHIAppSessionHandoff/1'
export const APP_SESSION_HANDOFF_ENDED = '__hashiAppSessionHandoffEnded'
export const APPLE_ONBOARDING_USER_AGENT = 'HASHIAppleOnboarding/1'
export const APPLE_LOGIN_ACTION = 'login-apple'
export const APPLE_ONBOARDING_PATH = '/profile/new'
export const ACCOUNT_WITHDRAWAL_PATH = '/withdrawal'
export const ACCOUNT_WITHDRAWN_ACTION = 'account-withdrawn'
export const ACCOUNT_WITHDRAWAL_USER_AGENT = 'HASHIAccountWithdrawal/1'
export const APPLE_ONBOARDING_REQUEST = 'apple-onboarding-request'
export const SAVE_APPLE_ONBOARDING_DRAFT = 'save-apple-onboarding-draft'
export const APPLE_ONBOARDING_RESUMED_EVENT = 'hashi:apple-onboarding-resumed'
export const CANCEL_APPLE_ONBOARDING_REQUEST = 'cancel-apple-onboarding-request'

const draftLimits = {
  nickname: 64,
  birthDate: 32,
  phoneNumber: 32,
  englishName: 256,
  email: 320,
  inviteCode: 128,
} as const

export type AppleOnboardingDraft = Record<keyof typeof draftLimits, string>
export type AppleOnboardingPhone =
  | { phase: 'verified' | 'expired'; phone: string }
  | {
      phase: 'issued' | 'unconfirmed'
      phone: string
      challengeId: string
      expiresAt: number
    }
export type AppleOnboardingResume = {
  id: number
  draft?: AppleOnboardingDraft
  phone?: AppleOnboardingPhone
}

export const isAppleOnboardingDraft = (
  value: unknown,
): value is AppleOnboardingDraft => {
  if (!value || typeof value !== 'object') return false
  const fields = value as Record<string, unknown>
  return (
    Object.keys(fields).length === Object.keys(draftLimits).length &&
    Object.entries(draftLimits).every(([key, max]) => {
      const field = fields[key]
      return typeof field === 'string' && field.length <= max
    })
  )
}

export const isAppleOnboardingResume = (
  value: unknown,
): value is AppleOnboardingResume => {
  if (!value || typeof value !== 'object' || !('id' in value)) return false
  if (
    typeof value.id !== 'number' ||
    !Number.isSafeInteger(value.id) ||
    value.id < 1
  )
    return false
  if ('draft' in value && !isAppleOnboardingDraft(value.draft)) return false
  if (!('phone' in value)) return true
  const phone = value.phone
  if (
    !phone ||
    typeof phone !== 'object' ||
    !('phase' in phone) ||
    !('phone' in phone) ||
    typeof phone.phone !== 'string' ||
    !/^010\d{8}$/.test(phone.phone)
  )
    return false
  return (
    phone.phase === 'verified' ||
    phone.phase === 'expired' ||
    ((phone.phase === 'issued' || phone.phase === 'unconfirmed') &&
      'challengeId' in phone &&
      isPhoneChallengeId(phone.challengeId) &&
      'expiresAt' in phone &&
      typeof phone.expiresAt === 'number' &&
      Number.isSafeInteger(phone.expiresAt))
  )
}

const isPhoneChallengeId = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value)

export const appleOnboardingEndpoints = {
  availability: 'api/v1/users/availability',
  invite: 'api/v1/users/onboarding/invite-code/validate',
  profileImage: 'api/v1/uploads/presigned-urls',
  issuePhoneChallenge: 'api/v1/users/onboarding/phone/challenges',
  confirmPhoneChallenge: 'api/v1/users/onboarding/phone/confirm',
  complete: 'api/v1/users/onboarding',
} as const

type AppleOnboardingOperation = keyof typeof appleOnboardingEndpoints
export type AppleOnboardingRequest = {
  operation: AppleOnboardingOperation
  body: Record<string, unknown>
}
export type AppleOnboardingResponse = {
  status: 'onboarding-response'
  httpStatus: number
  body: unknown
}

export const isAppleOnboardingRead = (operation: AppleOnboardingOperation) =>
  operation === 'availability' || operation === 'invite'

const hasValidPhoneChallengeBody = (
  operation: 'issuePhoneChallenge' | 'confirmPhoneChallenge',
  body: object,
) =>
  'phone' in body &&
  typeof body.phone === 'string' &&
  /^010\d{8}$/.test(body.phone) &&
  (operation === 'issuePhoneChallenge'
    ? Object.keys(body).length === 1
    : Object.keys(body).length === 2 &&
      'challengeId' in body &&
      isPhoneChallengeId(body.challengeId))

export const isAppleOnboardingRequest = (
  value: unknown,
): value is AppleOnboardingRequest =>
  typeof value === 'object' &&
  value !== null &&
  'operation' in value &&
  typeof value.operation === 'string' &&
  Object.hasOwn(appleOnboardingEndpoints, value.operation) &&
  'body' in value &&
  typeof value.body === 'object' &&
  value.body !== null &&
  !Array.isArray(value.body) &&
  (value.operation !== 'profileImage' ||
    ('usage' in value.body && value.body.usage === 'profile')) &&
  ((value.operation !== 'issuePhoneChallenge' &&
    value.operation !== 'confirmPhoneChallenge') ||
    hasValidPhoneChallengeBody(value.operation, value.body))

const appleLoginFailureReasons = [
  'invalid-code',
  'apple-rejected',
  'app-session-rejected',
  'route-unavailable',
  'device-limit',
  'apple-server-error',
  'service-unavailable',
  'timeout',
] as const

export type AppAppleLoginFailureReason =
  (typeof appleLoginFailureReasons)[number]
export type AppAppleLoginFailure = {
  status: 'apple-error'
  reason: AppAppleLoginFailureReason
}

export const isAppAppleLoginFailureReason = (
  value: unknown,
): value is AppAppleLoginFailureReason =>
  appleLoginFailureReasons.some((reason) => reason === value)
