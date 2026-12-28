import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import { NOTIFICATION_CHANNEL } from '@hashi/mobile-webview-protocol/notifications'

const mocks = vi.hoisted(() => ({
  storage: new Map<string, string>(),
  permission: 'denied' as 'denied' | 'granted',
  token: 'initial-token',
  account: 'a',
  linkedAccount: null as string | null,
  savedToken: null as string | null,
  reissues: 0,
  reissueResponse: undefined as
    | Promise<{ accessToken: string; refreshToken: string }>
    | undefined,
  logoutResponse: undefined as Promise<void> | undefined,
  requestPermission: vi.fn<() => Promise<void>>(),
  getToken: vi.fn<() => Promise<string>>(),
  effects: [] as (() => unknown)[],
  onForeground: undefined as ((state: string) => void) | undefined,
  onTokenRefresh: undefined as (() => void) | undefined,
  writes: [] as { token?: string; access: string | null }[],
  requests: [] as string[],
}))

vi.mock('expo', () => ({ requireOptionalNativeModule: () => null }))
vi.mock('react', () => ({
  useRef: (current: unknown) => ({ current }),
  useEffect: (effect: () => unknown) => mocks.effects.push(effect),
}))
vi.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  Linking: { openSettings: async () => undefined },
  AppState: {
    addEventListener: (_event: string, handler: (state: string) => void) => {
      mocks.onForeground = handler
      return { remove: vi.fn() }
    },
  },
}))
vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'device-only',
  getItemAsync: async (key: string) => mocks.storage.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    mocks.storage.set(key, value)
  },
  deleteItemAsync: async (key: string) => {
    mocks.storage.delete(key)
  },
}))
vi.mock('expo-application', () => ({
  getInstallationTimeAsync: async () => new Date('2026-12-14T00:00:00Z'),
}))
vi.mock('expo-crypto', () => ({
  randomUUID: () => '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
  CryptoDigestAlgorithm: { SHA256: 'SHA256' },
  CryptoEncoding: { BASE64: 'BASE64' },
  getRandomBytesAsync: async () => new Uint8Array(32),
  digestStringAsync: async () => 'challenge',
}))
vi.mock('@react-native-kakao/core', () => ({
  initializeKakaoSDK: async () => undefined,
}))
vi.mock('@react-native-kakao/user', () => ({
  login: async () => ({ accessToken: 'kakao-access' }),
}))
vi.mock('./nativePushProvider', () => ({
  pushConfigured: true,
  readNotificationPermission: async () => ({
    status: mocks.permission,
    canAskAgain: true,
  }),
  requestNotificationPermission: mocks.requestPermission,
  getFcmToken: mocks.getToken,
  subscribeFcmRefresh: async (handler: () => void) => {
    mocks.onTokenRefresh = handler
    return () => undefined
  },
  subscribePushReception: () => () => undefined,
}))

const settings = {
  pushEnabled: true,
  marketingConsent: false,
  marketingConsentChangedAt: null,
}
const tokens = () => ({
  accessToken: `${mocks.account}-access-${++mocks.reissues}`,
  refreshToken: `${mocks.account}-refresh-${mocks.reissues}`,
})
const bridgeRequest = (
  action: 'get-state' | 'request-permission' | 'complete-consent',
) =>
  ({
    nativeEvent: {
      url: 'https://app.example.test/',
      data: JSON.stringify({
        channel: NOTIFICATION_CHANNEL,
        id: '0086ac93-d40d-44c1-8439-86e6b474cb92',
        documentId: '648cf0a8-c4b7-486d-8bc9-4629bb2bb97c',
        expiresAt: Date.now() + 120_000,
        action,
      }),
    },
  }) as WebViewMessageEvent
const setupBridge = async () => {
  const { useNotificationBridge: createBridge } =
    await import('../../webview/useNotificationBridge')
  const injectJavaScript = vi.fn()
  const view = { injectJavaScript } as unknown as WebView
  return {
    receive: createBridge('https://app.example.test', { current: view }),
    injectJavaScript,
  }
}
const restoreMember = async () => {
  const { nativeAppAuth } = await import('../auth/nativeAppAuth')
  expect((await nativeAppAuth.restore()).status).toBe('exchange')
  await vi.waitFor(() => expect(mocks.linkedAccount).toBe('a'))
  return nativeAppAuth
}

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  mocks.storage.clear()
  mocks.storage.set('hashi.app.refresh.v1', 'a-refresh')
  mocks.permission = 'denied'
  mocks.token = 'initial-token'
  mocks.account = 'a'
  mocks.linkedAccount = null
  mocks.savedToken = null
  mocks.reissues = 0
  mocks.reissueResponse = undefined
  mocks.logoutResponse = undefined
  mocks.effects = []
  mocks.writes = []
  mocks.requests = []
  mocks.onForeground = undefined
  mocks.onTokenRefresh = undefined
  mocks.requestPermission.mockImplementation(async () => {
    mocks.permission = 'granted'
  })
  mocks.getToken.mockImplementation(async () => mocks.token)
  vi.stubEnv('EXPO_PUBLIC_API_URL', 'https://api.example.test')
  vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', 'native-key')
  vi.stubGlobal('fetch', async (input: URL, init: RequestInit) => {
    const path = input.pathname
    mocks.requests.push(path)
    let data: unknown
    if (path.endsWith('/app/reissue'))
      data = await (mocks.reissueResponse ?? tokens())
    else if (path.endsWith('/app/kakao/login'))
      data = { registered: true, tokens: tokens() }
    else if (path.endsWith('/webview/code')) data = { code: 'c'.repeat(43) }
    else if (path.endsWith('/app/logout')) {
      await mocks.logoutResponse
      mocks.linkedAccount = null
      data = null
    } else if (path.endsWith('/notification-devices/me')) {
      const body = JSON.parse(init.body as string) as { pushToken?: string }
      const access = new Headers(init.headers).get('Authorization')
      mocks.writes.push({ token: body.pushToken, access })
      if (access) mocks.linkedAccount = access.slice(7, 8)
      // The server permits guest token updates only while the device is unlinked.
      if ((access || mocks.linkedAccount === null) && body.pushToken)
        mocks.savedToken = body.pushToken
      data = settings
    } else throw new Error(`Unexpected request: ${path}`)
    return new Response(JSON.stringify({ success: true, data }))
  })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('registers a post-login permission grant with the current app session', async () => {
  await restoreMember()
  const bridge = await setupBridge()
  bridge.receive(bridgeRequest('request-permission'))
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(mocks.savedToken).toBe('initial-token')
  expect(mocks.writes.at(-1)?.access).toBe('Bearer a-access-1')
  expect(bridge.injectJavaScript.mock.calls[0][0]).not.toContain('a-access')
  expect(bridge.injectJavaScript.mock.calls[0][0]).not.toContain(
    'initial-token',
  )
})

it.each(['token refresh', 'foreground', 'get-state'] as const)(
  'updates a linked member token without rotating valid authentication on %s',
  async (trigger) => {
    mocks.permission = 'granted'
    await restoreMember()
    expect(mocks.savedToken).toBe('initial-token')
    const { useNativeNotifications } = await import('./useNativeNotifications')
    useNativeNotifications()
    mocks.effects[0]()
    await vi.waitFor(() => expect(mocks.onTokenRefresh).toBeDefined())
    await vi.waitFor(() => expect(mocks.writes.length).toBeGreaterThan(1))
    mocks.token = 'rotated-token'
    if (trigger === 'token refresh') mocks.onTokenRefresh?.()
    else if (trigger === 'foreground') mocks.onForeground?.('active')
    else (await setupBridge()).receive(bridgeRequest('get-state'))
    await vi.waitFor(() => expect(mocks.savedToken).toBe('rotated-token'))
    expect(mocks.writes.at(-1)?.access).toBe('Bearer a-access-1')
    expect(mocks.reissues).toBe(1)
  },
)

it('acquires authentication after an open OS dialog without blocking logout or crossing accounts', async () => {
  const nativeAppAuth = await restoreMember()
  const dialog = Promise.withResolvers<void>()
  mocks.requestPermission.mockReturnValueOnce(dialog.promise)
  const bridge = await setupBridge()
  bridge.receive(bridgeRequest('request-permission'))
  await vi.waitFor(() => expect(mocks.requestPermission).toHaveBeenCalledOnce())
  expect(mocks.reissues).toBe(1)
  expect((await nativeAppAuth.logout()).status).toBe('signed-out')
  mocks.account = 'b'
  expect((await nativeAppAuth.login()).status).toBe('exchange')
  await vi.waitFor(() => expect(mocks.linkedAccount).toBe('b'))
  const writesBeforeDismissal = mocks.writes.length
  mocks.permission = 'granted'
  dialog.resolve()
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(mocks.writes).toHaveLength(writesBeforeDismissal)
  expect(mocks.linkedAccount).toBe('b')
})

it('reuses the current session after the OS permission dialog completes', async () => {
  await restoreMember()
  const dialog = Promise.withResolvers<void>()
  mocks.requestPermission.mockReturnValueOnce(dialog.promise)
  const bridge = await setupBridge()
  bridge.receive(bridgeRequest('request-permission'))
  await vi.waitFor(() => expect(mocks.requestPermission).toHaveBeenCalledOnce())
  expect(mocks.reissues).toBe(1)
  mocks.permission = 'granted'
  dialog.resolve()
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(mocks.savedToken).toBe('initial-token')
  expect(mocks.reissues).toBe(1)
  expect(mocks.writes.at(-1)?.access).toBe('Bearer a-access-1')
})

it('does not block a WebView handoff behind a notification token lookup', async () => {
  mocks.permission = 'granted'
  const nativeAppAuth = await restoreMember()
  const token = Promise.withResolvers<string>()
  mocks.getToken.mockReturnValueOnce(token.promise)
  const bridge = await setupBridge()
  bridge.receive(bridgeRequest('get-state'))
  await vi.waitFor(() => expect(mocks.getToken).toHaveBeenCalledTimes(2))
  let delivered = false
  const restoring = nativeAppAuth.restore().then((result) => {
    delivered = result.status === 'exchange'
  })
  try {
    await vi.waitFor(() => expect(delivered).toBe(true))
  } finally {
    token.resolve('initial-token')
    await restoring
  }
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
})

it('does not register a stale refresh result after logout and a new account login', async () => {
  mocks.reissueResponse = Promise.resolve({
    accessToken: `a.${btoa(JSON.stringify({ exp: 1 }))}.sig`,
    refreshToken: 'expired-refresh',
  })
  const nativeAppAuth = await restoreMember()
  const reissue = Promise.withResolvers<{
    accessToken: string
    refreshToken: string
  }>()
  mocks.reissueResponse = reissue.promise
  const bridge = await setupBridge()
  bridge.receive(bridgeRequest('get-state'))
  await vi.waitFor(() =>
    expect(
      mocks.requests.filter((path) => path.endsWith('/app/reissue')),
    ).toHaveLength(2),
  )
  const loggingOut = nativeAppAuth.logout()
  mocks.reissueResponse = undefined
  reissue.resolve({
    accessToken: 'a-access-late',
    refreshToken: 'a-refresh-late',
  })
  expect((await loggingOut).status).toBe('signed-out')
  mocks.account = 'b'
  expect((await nativeAppAuth.login()).status).toBe('exchange')
  await vi.waitFor(() => expect(mocks.linkedAccount).toBe('b'))
  expect(
    mocks.writes.some((write) => write.access === 'Bearer a-access-late'),
  ).toBe(false)
  expect(mocks.writes.filter((write) => write.access === null)).toHaveLength(0)
})

it('keeps persisted unconfirmed logout ahead of authentication and token registration', async () => {
  mocks.storage.set(
    'hashi.app.pending-logout.v1',
    JSON.stringify({
      refreshToken: 'old-cleanup-proof',
      installationId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
    }),
  )
  const bridge = await setupBridge()
  bridge.receive(bridgeRequest('get-state'))
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(mocks.requests).toHaveLength(0)
  expect(mocks.getToken).not.toHaveBeenCalled()
})

it('registers a guest without opening authentication', async () => {
  mocks.storage.delete('hashi.app.refresh.v1')
  mocks.permission = 'granted'
  const bridge = await setupBridge()
  bridge.receive(bridgeRequest('get-state'))
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(mocks.savedToken).toBe('initial-token')
  expect(mocks.requests).toEqual(['/api/v1/notification-devices/me'])
  expect(mocks.writes[0].access).toBeNull()
})

it('refreshes authenticated state before completing consent without a native snapshot', async () => {
  mocks.permission = 'granted'
  await restoreMember()
  const { nativeNotifications, notificationConsentHistory } =
    await import('./nativeNotifications')
  const snapshot = vi
    .spyOn(nativeNotifications, 'getSnapshot')
    .mockReturnValue(null)
  mocks.token = 'consent-fallback-token'
  const bridge = await setupBridge()
  bridge.receive(bridgeRequest('complete-consent'))
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(mocks.savedToken).toBe('consent-fallback-token')
  expect(mocks.writes.at(-1)?.access).toBe('Bearer a-access-1')
  expect(
    await notificationConsentHistory.isCompleted(
      '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
    ),
  ).toBe(true)
  expect(mocks.requestPermission).not.toHaveBeenCalled()
  snapshot.mockRestore()
})

it('awaits the original pending logout before lifecycle guest registration', async () => {
  mocks.storage.delete('hashi.app.refresh.v1')
  mocks.storage.set(
    'hashi.app.pending-logout.v1',
    JSON.stringify({
      refreshToken: 'cleanup-refresh',
      installationId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
    }),
  )
  mocks.storage.set('hashi.app.logout-intent.v1', 'pending')
  mocks.linkedAccount = 'a'
  const logout = Promise.withResolvers<void>()
  mocks.logoutResponse = logout.promise
  const { useNativeNotifications } = await import('./useNativeNotifications')
  useNativeNotifications()
  mocks.effects[0]()
  await vi.waitFor(() =>
    expect(mocks.requests).toContain('/api/v1/auth/app/logout'),
  )
  expect(mocks.writes).toHaveLength(0)
  expect(mocks.getToken).not.toHaveBeenCalled()
  logout.resolve()
  await vi.waitFor(() => expect(mocks.writes).toHaveLength(1))
  expect(mocks.linkedAccount).toBeNull()
  expect(mocks.writes[0].access).toBeNull()
  expect(mocks.storage.has('hashi.app.pending-logout.v1')).toBe(false)
  expect(mocks.storage.get('hashi.app.logout-intent.v1')).toBe('confirmed')
  expect(mocks.reissues).toBe(0)
})

it('blocks lifecycle guest registration when an unconfirmed logout intent has no proof', async () => {
  mocks.storage.delete('hashi.app.refresh.v1')
  mocks.storage.set('hashi.app.logout-intent.v1', 'pending')
  const { useNativeNotifications } = await import('./useNativeNotifications')
  const { retryPendingLogout } = await import('../auth/nativeAppAuth')
  useNativeNotifications()
  mocks.effects[0]()
  await vi.waitFor(() => expect(mocks.onTokenRefresh).toBeDefined())
  expect((await retryPendingLogout())?.status).toBe('logout-unconfirmed')
  expect(mocks.requests).toHaveLength(0)
  expect(mocks.getToken).not.toHaveBeenCalled()
  expect(mocks.storage.get('hashi.app.logout-intent.v1')).toBe('pending')
})

it('allows fresh login after updating from a completed legacy logout, including restart', async () => {
  mocks.storage.set('hashi.app.logout-intent.v1', '1')
  mocks.storage.delete('hashi.app.refresh.v1')
  const first = await import('../auth/nativeAppAuth')
  expect(await first.nativeAppAuth.restore()).toEqual({ status: 'signed-out' })
  vi.resetModules()
  const restarted = await import('../auth/nativeAppAuth')
  expect((await restarted.nativeAppAuth.login()).status).toBe('exchange')
  expect(mocks.requests.some((path) => path.endsWith('/app/kakao/login'))).toBe(
    true,
  )
  expect(mocks.requests.some((path) => path.endsWith('/app/logout'))).toBe(
    false,
  )
})
