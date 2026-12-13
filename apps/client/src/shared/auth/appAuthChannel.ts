import {
  APPLE_AUTH_USER_AGENT,
  APPLE_LOGIN_ACTION,
  isAppAppleLoginFailureReason,
  type AppAppleLoginFailure,
} from '@hashi/mobile-webview-protocol/auth'

const CHANNEL = 'hashi-app-auth-v1'

type Action = 'login' | 'restore' | 'logout' | typeof APPLE_LOGIN_ACTION
export type AppAuthRestoreOptions = { resumeAppleOnboarding: true }

type Reply =
  | { status: 'exchange'; code: string; codeVerifier: string }
  | { status: 'apple-onboarding' }
  | AppAppleLoginFailure
  | {
      status: 'signed-out' | 'unregistered' | 'cancelled' | 'logout-unconfirmed'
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

const parseReply = (
  value: unknown,
  action: Action,
  resumeAppleOnboarding: boolean,
): Reply => {
  if (!value || typeof value !== 'object' || !('status' in value)) {
    throw new Error('Invalid app auth reply')
  }

  const { status } = value
  if (
    action === 'restore' &&
    resumeAppleOnboarding &&
    status === 'apple-onboarding'
  ) {
    return { status }
  }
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
    status === 'unregistered' ||
    status === 'cancelled' ||
    status === 'logout-unconfirmed'
  )
    return { status }
  throw new Error('App auth failed')
}

const pending = new Map<Action | 'restore-apple-onboarding', Promise<Reply>>()

export const requestAppAuth = (
  action: Action,
  options?: AppAuthRestoreOptions,
) => {
  if (action === APPLE_LOGIN_ACTION && !supportsAppAppleLogin()) {
    return Promise.reject(new Error('Apple app auth bridge unavailable'))
  }
  const resumeAppleOnboarding =
    action === 'restore' && options?.resumeAppleOnboarding === true
  const key = resumeAppleOnboarding ? 'restore-apple-onboarding' : action
  const existing = pending.get(key)
  if (existing) return existing
  const promise = new Promise<Reply>((resolve, reject) => {
    const bridge = getBridge()
    if (!bridge) {
      reject(new Error('App auth bridge unavailable'))
      return
    }
    const id = crypto.randomUUID()
    const cleanup = () => {
      window.removeEventListener(CHANNEL, receive)
      clearTimeout(timeout)
    }
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail
      if (detail?.id !== id) return
      cleanup()
      try {
        resolve(parseReply(detail, action, resumeAppleOnboarding))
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
    try {
      bridge.postMessage(
        JSON.stringify({
          channel: CHANNEL,
          id,
          action,
          ...(resumeAppleOnboarding ? { resumeAppleOnboarding: true } : {}),
        }),
      )
    } catch (error) {
      cleanup()
      reject(error)
    }
  }).finally(() => pending.delete(key))
  pending.set(key, promise)
  return promise
}
