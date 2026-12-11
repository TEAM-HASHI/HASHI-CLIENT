const CHANNEL = 'hashi-app-auth-v1'

type Action = 'login' | 'restore' | 'logout'
type Reply =
  | { status: 'exchange'; code: string; codeVerifier: string }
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

const parseReply = (value: unknown): Reply => {
  if (!value || typeof value !== 'object' || !('status' in value)) {
    throw new Error('Invalid app auth reply')
  }

  const { status } = value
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

const pending = new Map<Action, Promise<Reply>>()

export const requestAppAuth = (action: Action) => {
  const existing = pending.get(action)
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
        resolve(parseReply(detail))
      } catch (error) {
        reject(error)
      }
    }
    const timeout = setTimeout(
      () => {
        cleanup()
        reject(new Error('App auth timed out'))
      },
      action === 'login' ? 180_000 : 65_000,
    )
    window.addEventListener(CHANNEL, receive)
    try {
      bridge.postMessage(JSON.stringify({ channel: CHANNEL, id, action }))
    } catch (error) {
      cleanup()
      reject(error)
    }
  }).finally(() => pending.delete(action))
  pending.set(action, promise)
  return promise
}
