export const APPLE_AUTH_USER_AGENT = 'HASHIAppleAuth/1'
export const APPLE_LOGIN_ACTION = 'login-apple'
export const APPLE_ONBOARDING_PATH = '/profile/new'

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
