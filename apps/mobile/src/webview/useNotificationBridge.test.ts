import { beforeEach, expect, it, vi } from 'vitest'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import { NOTIFICATION_CHANNEL } from '@hashi/mobile-webview-protocol/notifications'
import { nativeNotifications } from '../features/notifications/nativeNotifications'
import { NotificationRegistrationError } from '../features/notifications/notificationDevice'
import { useNotificationBridge } from './useNotificationBridge'

vi.mock('react', () => ({ useRef: (current: unknown) => ({ current }) }))
vi.mock('../features/notifications/nativeNotifications', () => ({
  nativeNotifications: {
    refresh: vi.fn(),
    requestPermission: vi.fn(),
    openSettings: vi.fn(),
    getSnapshot: vi.fn(),
  },
}))
vi.mock('../features/auth/nativeAppAuth', () => ({
  refreshNotificationDevice: () => nativeNotifications.refresh(),
  requestNotificationPermission: () => nativeNotifications.requestPermission(),
}))
const state = {
  installationId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
  platform: 'IOS' as const,
  permission: 'denied' as const,
  canAskAgain: true,
  configured: false,
  tokenAvailable: false,
  registered: true,
}
const makeRequest = (overrides = {}, url = 'https://app.example.test/') =>
  ({
    nativeEvent: {
      url,
      data: JSON.stringify({
        channel: NOTIFICATION_CHANNEL,
        id: state.installationId,
        documentId: '0086ac93-d40d-44c1-8439-86e6b474cb92',
        expiresAt: Date.now() + 30_000,
        action: 'get-state',
        ...overrides,
      }),
    },
  }) as WebViewMessageEvent
const useSetupBridge = () => {
  const injectJavaScript = vi.fn()
  const ref: { current: WebView | null } = {
    current: { injectJavaScript } as unknown as WebView,
  }
  return {
    onMessage: useNotificationBridge('https://app.example.test', ref),
    ref,
    injectJavaScript,
  }
}
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(nativeNotifications.refresh).mockResolvedValue(state)
  vi.mocked(nativeNotifications.requestPermission).mockResolvedValue(state)
})

it('rejects external, expired, malformed and replayed requests', async () => {
  const bridge = useSetupBridge()
  bridge.onMessage(makeRequest({}, 'https://other.example.test/'))
  bridge.onMessage(makeRequest({ expiresAt: Date.now() - 1 }))
  bridge.onMessage(makeRequest({ action: 'logout' }))
  expect(nativeNotifications.refresh).not.toHaveBeenCalled()
  bridge.onMessage(makeRequest())
  bridge.onMessage(makeRequest())
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(nativeNotifications.refresh).toHaveBeenCalledOnce()
  expect(nativeNotifications.requestPermission).not.toHaveBeenCalled()
})

it('requests OS permission only for the explicit action', async () => {
  const bridge = useSetupBridge()
  bridge.onMessage(makeRequest({ action: 'request-permission' }))
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(nativeNotifications.requestPermission).toHaveBeenCalledOnce()
})

it('ignores a reply for a replaced WebView', async () => {
  const pending = Promise.withResolvers<typeof state>()
  vi.mocked(nativeNotifications.refresh).mockReturnValueOnce(pending.promise)
  const bridge = useSetupBridge()
  bridge.onMessage(makeRequest())
  bridge.ref.current = null
  pending.resolve(state)
  await pending.promise
  expect(bridge.injectJavaScript).not.toHaveBeenCalled()
})

it('reports current permission with registered=false when registration fails', async () => {
  const bridge = useSetupBridge()
  vi.mocked(nativeNotifications.refresh).mockRejectedValueOnce(
    new NotificationRegistrationError(
      { ...state, registered: false },
      new Error('offline'),
    ),
  )
  vi.mocked(nativeNotifications.getSnapshot).mockReturnValue({
    ...state,
    registered: false,
  })
  bridge.onMessage(makeRequest())
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(bridge.injectJavaScript.mock.calls[0][0]).toContain(
    '"registered":false',
  )
})

it.each(['get-state', 'request-permission', 'open-settings'] as const)(
  'does not report a cached grant as success when %s fails',
  async (action) => {
    const bridge = useSetupBridge()
    vi.mocked(nativeNotifications.getSnapshot).mockReturnValue({
      ...state,
      permission: 'granted',
      registered: true,
    })
    const failure = new Error('native permission/settings failure')
    vi.mocked(nativeNotifications.refresh).mockRejectedValue(failure)
    vi.mocked(nativeNotifications.requestPermission).mockRejectedValue(failure)
    vi.mocked(nativeNotifications.openSettings).mockRejectedValue(failure)
    bridge.onMessage(makeRequest({ action }))
    await vi.waitFor(() =>
      expect(bridge.injectJavaScript).toHaveBeenCalledOnce(),
    )
    expect(bridge.injectJavaScript.mock.calls[0][0]).toContain(
      '"status":"error"',
    )
    expect(bridge.injectJavaScript.mock.calls[0][0]).not.toContain(
      '"permission":"granted"',
    )
  },
)
