import {
  ACCOUNT_WITHDRAWN_ACTION,
  ACCOUNT_WITHDRAWAL_USER_AGENT,
  APPLE_AUTH_USER_AGENT,
  APPLE_LOGIN_ACTION,
  APPLE_ONBOARDING_REQUEST,
  APPLE_ONBOARDING_USER_AGENT,
  CANCEL_APPLE_ONBOARDING_REQUEST,
  SAVE_APPLE_ONBOARDING_DRAFT,
  isAppAppleLoginFailureReason,
  isAppleOnboardingResume,
  type AppAppleLoginFailure,
  type AppleOnboardingRequest,
  type AppleOnboardingDraft,
  type AppleOnboardingResume,
  type AppleOnboardingResponse,
} from '@hashi/mobile-webview-protocol/auth'

const CHANNEL = 'hashi-app-auth-v1'

type AuthCall =
  | [action: 'login' | typeof APPLE_LOGIN_ACTION]
  | [action: 'logout' | typeof ACCOUNT_WITHDRAWN_ACTION]
  | [action: 'restore', options?: { resumeAppleOnboarding: true }]
  | [
      action: typeof APPLE_ONBOARDING_REQUEST,
      options: {
        request: AppleOnboardingRequest
        signal?: AbortSignal
      },
    ]
type Action = AuthCall[0]

type Reply =
  | { status: 'exchange'; code: string; codeVerifier: string }
  | {
      status: 'apple-onboarding' | 'unregistered'
      onboarding?: AppleOnboardingResume
    }
  | { status: 'apple-onboarding-expired' }
  | { status: 'apple-onboarding-completed' }
  | AppleOnboardingResponse
  | AppAppleLoginFailure
  | {
      status: 'signed-out' | 'cancelled' | 'logout-unconfirmed'
    }

export const isHashiApp = () =>
  typeof window !== 'undefined' &&
  window.top === window &&
  /\bHASHIApp\/1\b/.test(window.navigator.userAgent)

const getBridge = () => {
  if (!isHashiApp()) return undefined
  const bridge = (
    window as Window & {
      ReactNativeWebView?: { postMessage: (message: string) => void }
    }
  ).ReactNativeWebView
  return typeof bridge?.postMessage === 'function' ? bridge : undefined
}

export const supportsAppAppleLogin = () =>
  Boolean(getBridge()) &&
  window.navigator.userAgent.split(/\s+/).includes(APPLE_AUTH_USER_AGENT)

export const supportsAppAppleOnboarding = () =>
  supportsAppAppleLogin() &&
  window.navigator.userAgent.split(/\s+/).includes(APPLE_ONBOARDING_USER_AGENT)

export const supportsAppWithdrawalCleanup = () =>
  Boolean(getBridge()) &&
  window.navigator.userAgent
    .split(/\s+/)
    .includes(ACCOUNT_WITHDRAWAL_USER_AGENT)

export const saveAppleOnboardingDraft = (
  sessionId: number,
  draft: AppleOnboardingDraft,
) => {
  try {
    getBridge()?.postMessage(
      JSON.stringify({
        channel: CHANNEL,
        action: SAVE_APPLE_ONBOARDING_DRAFT,
        sessionId,
        draft,
      }),
    )
  } catch {
    // The form remains usable if the WebView has already detached.
  }
}

const parseReply = (
  value: unknown,
  action: Action,
  resumeAppleOnboarding: boolean,
  completingOnboarding: boolean,
): Reply => {
  if (!value || typeof value !== 'object' || !('status' in value)) {
    throw new Error('Invalid app auth reply')
  }

  const { status } = value
  if (
    action === APPLE_ONBOARDING_REQUEST &&
    status === 'onboarding-response' &&
    'httpStatus' in value &&
    typeof value.httpStatus === 'number' &&
    Number.isInteger(value.httpStatus) &&
    value.httpStatus >= 200 &&
    value.httpStatus <= 599 &&
    'body' in value
  ) {
    return { status, httpStatus: value.httpStatus, body: value.body }
  }
  if (
    (action === 'restore' &&
      resumeAppleOnboarding &&
      status === 'apple-onboarding') ||
    status === 'unregistered'
  )
    return 'onboarding' in value && isAppleOnboardingResume(value.onboarding)
      ? { status, onboarding: value.onboarding }
      : { status }
  if (
    (resumeAppleOnboarding || action === APPLE_ONBOARDING_REQUEST) &&
    status === 'apple-onboarding-expired'
  )
    return { status }
  if (completingOnboarding && status === 'apple-onboarding-completed')
    return { status }
  if (
    action === APPLE_LOGIN_ACTION &&
    status === 'apple-error' &&
    'reason' in value &&
    isAppAppleLoginFailureReason(value.reason)
  ) {
    return { status, reason: value.reason }
  }
  if (
    status === 'exchange' &&
    'code' in value &&
    'codeVerifier' in value &&
    typeof value.code === 'string' &&
    /^[A-Za-z0-9_-]{43}$/.test(value.code) &&
    typeof value.codeVerifier === 'string' &&
    /^[A-Za-z0-9._~-]{43,128}$/.test(value.codeVerifier)
  ) {
    return { status, code: value.code, codeVerifier: value.codeVerifier }
  }
  if (
    status === 'signed-out' ||
    status === 'cancelled' ||
    status === 'logout-unconfirmed'
  )
    return { status }
  throw new Error('App auth failed')
}

const pending = new Map<Action | 'restore-apple-onboarding', Promise<Reply>>()

export const requestAppAuth = (...[action, options]: AuthCall) => {
  if (
    (action === APPLE_LOGIN_ACTION && !supportsAppAppleLogin()) ||
    (action === APPLE_ONBOARDING_REQUEST && !supportsAppAppleOnboarding())
  ) {
    return Promise.reject(new Error('Apple app auth bridge unavailable'))
  }
  const resumeAppleOnboarding =
    action === 'restore' && options?.resumeAppleOnboarding === true
  const onboardingRequest =
    action === APPLE_ONBOARDING_REQUEST ? options.request : undefined
  const signal =
    action === APPLE_ONBOARDING_REQUEST ? options.signal : undefined
  const completingOnboarding = onboardingRequest?.operation === 'complete'
  const key = resumeAppleOnboarding ? 'restore-apple-onboarding' : action
  const existing = onboardingRequest ? undefined : pending.get(key)
  if (existing) return existing
  const promise = new Promise<Reply>((resolve, reject) => {
    const bridge = getBridge()
    if (!bridge) {
      reject(new Error('App auth bridge unavailable'))
      return
    }
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }
    const id = crypto.randomUUID()
    const cancel = () => {
      cleanup()
      try {
        bridge.postMessage(
          JSON.stringify({
            channel: CHANNEL,
            id,
            action: CANCEL_APPLE_ONBOARDING_REQUEST,
          }),
        )
      } catch {
        // Local cancellation is still final if the WebView has detached.
      }
      reject(signal?.reason)
    }
    const cleanup = () => {
      window.removeEventListener(CHANNEL, receive)
      signal?.removeEventListener('abort', cancel)
      clearTimeout(timeout)
    }
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail
      if (detail?.id !== id) return
      cleanup()
      try {
        resolve(
          parseReply(
            detail,
            action,
            resumeAppleOnboarding,
            completingOnboarding,
          ),
        )
      } catch (error) {
        reject(error)
      }
    }
    const timeout = setTimeout(
      () => {
        cleanup()
        reject(new Error('App auth timed out'))
      },
      action === 'login' || action === APPLE_LOGIN_ACTION ? 180_000 : 65_000,
    )
    window.addEventListener(CHANNEL, receive)
    signal?.addEventListener('abort', cancel, { once: true })
    try {
      bridge.postMessage(
        JSON.stringify({
          channel: CHANNEL,
          id,
          action,
          ...(resumeAppleOnboarding ? { resumeAppleOnboarding: true } : {}),
          ...(onboardingRequest ? { request: onboardingRequest } : {}),
        }),
      )
    } catch (error) {
      cleanup()
      reject(error)
    }
  }).finally(() => {
    if (!onboardingRequest) pending.delete(key)
  })
  if (!onboardingRequest) pending.set(key, promise)
  return promise
}
