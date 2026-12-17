export const APPLE_AUTH_USER_AGENT = 'HASHIAppleAuth/1'
export const APP_SESSION_HANDOFF_USER_AGENT = 'HASHIAppSessionHandoff/1'
export const APP_SESSION_HANDOFF_ENDED = '__hashiAppSessionHandoffEnded'
export const APPLE_ONBOARDING_USER_AGENT = 'HASHIAppleOnboarding/1'
export const APPLE_LOGIN_ACTION = 'login-apple'
export const APPLE_ONBOARDING_PATH = '/profile/new'
export const APPLE_ONBOARDING_REQUEST = 'apple-onboarding-request'
export const CANCEL_APPLE_ONBOARDING_REQUEST = 'cancel-apple-onboarding-request'

export const appleOnboardingEndpoints = {
  availability: 'api/v1/users/availability',
  invite: 'api/v1/users/onboarding/invite-code/validate',
  profileImage: 'api/v1/uploads/presigned-urls',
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
    ('usage' in value.body && value.body.usage === 'profile'))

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
