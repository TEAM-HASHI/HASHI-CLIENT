import { beforeEach, expect, it, vi } from 'vitest'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import { NOTIFICATION_CHANNEL } from '@hashi/mobile-webview-protocol/notifications'
import {
  nativeNotifications,
  notificationConsentHistory,
} from '../features/notifications/nativeNotifications'
import { NotificationRegistrationError } from '../features/notifications/notificationDevice'
import { useNotificationBridge } from './useNotificationBridge'

const { appStateHandlers } = vi.hoisted(() => ({
  appStateHandlers: [] as ((state: string) => void)[],
}))
vi.mock('react', () => ({
  useRef: (current: unknown) => ({ current }),
  useEffect: (effect: () => void) => effect(),
}))
vi.mock('react-native', () => ({
  AppState: {
    addEventListener: (_name: string, callback: (state: string) => void) => {
      appStateHandlers.push(callback)
      return { remove: vi.fn() }
    },
  },
}))
vi.mock('../features/notifications/nativeNotifications', () => ({
  notificationConsentHistory: { isCompleted: vi.fn(), complete: vi.fn() },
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
  appStateHandlers.length = 0
  vi.resetAllMocks()
  vi.mocked(nativeNotifications.refresh).mockResolvedValue(state)
  vi.mocked(nativeNotifications.requestPermission).mockResolvedValue(state)
  vi.mocked(nativeNotifications.getSnapshot).mockReturnValue(state)
  vi.mocked(notificationConsentHistory.isCompleted).mockResolvedValue(false)
})

it('앱으로 복귀하면 현재 웹뷰에 권한 재조회 이벤트를 보낸다', () => {
  const bridge = useSetupBridge()
  appStateHandlers[0]('background')
  expect(bridge.injectJavaScript).not.toHaveBeenCalled()
  appStateHandlers[0]('active')
  expect(bridge.injectJavaScript).toHaveBeenCalledOnce()
  expect(bridge.injectJavaScript.mock.calls[0][0]).toContain(
    'hashi:notification-state-changed',
  )
  expect(bridge.injectJavaScript.mock.calls[0][0]).toContain(
    'location.origin===',
  )
})

it('완료 이력을 조회하고 선택 완료 액션에서만 영속 저장한다', async () => {
  const bridge = useSetupBridge()
  bridge.onMessage(makeRequest())
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(bridge.injectJavaScript.mock.calls[0][0]).toContain(
    '"consentCompleted":false',
  )
  expect(notificationConsentHistory.complete).not.toHaveBeenCalled()
  bridge.onMessage(
    makeRequest({
      id: 'd6cf5f13-e2c4-4aeb-b692-b970ba941f48',
      action: 'complete-consent',
    }),
  )
  await vi.waitFor(() =>
    expect(bridge.injectJavaScript).toHaveBeenCalledTimes(2),
  )
  expect(notificationConsentHistory.complete).toHaveBeenCalledWith(
    state.installationId,
  )
  expect(bridge.injectJavaScript.mock.calls[1][0]).toContain(
    '"consentCompleted":true',
  )
  expect(nativeNotifications.requestPermission).not.toHaveBeenCalled()
})

it('최초 안내 이력 저장 실패를 성공으로 응답하지 않는다', async () => {
  vi.mocked(notificationConsentHistory.complete).mockRejectedValue(
    new Error('storage'),
  )
  const bridge = useSetupBridge()
  bridge.onMessage(makeRequest({ action: 'complete-consent' }))
  await vi.waitFor(() => expect(bridge.injectJavaScript).toHaveBeenCalledOnce())
  expect(bridge.injectJavaScript.mock.calls[0][0]).toContain('"status":"error"')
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
