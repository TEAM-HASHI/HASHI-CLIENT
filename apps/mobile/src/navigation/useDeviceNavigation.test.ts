import { encodeWebNavigationMessage } from '@hashi/mobile-webview-protocol'
import type { GestureResponderEvent } from 'react-native'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import { beforeEach, expect, it, vi } from 'vitest'

import { useDeviceNavigation } from './useDeviceNavigation'

const { addBackListener, showAlert, clearPreview, resetPreview, device, refs } =
  vi.hoisted(() => ({
    addBackListener: vi.fn<
      (event: string, listener: () => boolean) => { remove: () => void }
    >(() => ({
      remove: vi.fn(),
    })),
    showAlert: vi.fn(),
    clearPreview: vi.fn(),
    resetPreview: vi.fn(),
    device: { os: 'android', fontScale: 1 },
    refs: { index: 0, values: [] as { current: unknown }[] },
  }))

vi.mock('react', () => ({
  useRef: (current: unknown) => {
    const index = refs.index++
    return (refs.values[index] ??= { current })
  },
  useState: (value: unknown) => [
    typeof value === 'function' ? value() : value,
    vi.fn(),
  ],
  useCallback: (callback: unknown) => callback,
  useEffect: (effect: () => void) => effect(),
}))

vi.mock('react-native', () => ({
  Alert: { alert: showAlert },
  AccessibilityInfo: {
    addEventListener: () => ({ remove: vi.fn() }),
    isReduceMotionEnabled: async () => false,
  },
  BackHandler: { addEventListener: addBackListener },
  Platform: {
    get OS() {
      return device.os
    },
  },
  useWindowDimensions: () => ({ width: 400, fontScale: device.fontScale }),
}))

vi.mock('./useBackPreview', () => ({
  useBackPreview: () => ({
    clearScene: vi.fn(),
    reset: resetPreview,
    clearHistory: clearPreview,
  }),
}))

beforeEach(() => {
  vi.clearAllMocks()
  device.os = 'android'
  device.fontScale = 1
  refs.index = 0
  refs.values = []
})

it('lets Android handle back until the current web document is ready', () => {
  vi.useFakeTimers()
  try {
    const url = 'https://mobile-qa.example.test/'
    const injectJavaScript = vi.fn()
    const { onMessage, reset } = useDeviceNavigation(url, false, {
      current: { injectJavaScript } as unknown as WebView,
    })
    const pressBack = addBackListener.mock.lastCall![1]
    const receive = (
      message: Parameters<typeof encodeWebNavigationMessage>[0],
    ) =>
      onMessage({
        nativeEvent: { url, data: encodeWebNavigationMessage(message) },
      } as WebViewMessageEvent)

    expect(pressBack()).toBe(false)
    vi.runOnlyPendingTimers()
    expect(injectJavaScript).not.toHaveBeenCalled()
    expect(showAlert).not.toHaveBeenCalled()

    receive({ type: 'navigation-state', documentId: 'first', key: 'home' })
    expect(pressBack()).toBe(true)
    expect(pressBack()).toBe(true)
    expect(injectJavaScript).toHaveBeenCalledOnce()

    receive({ type: 'navigation-unloading', documentId: 'unrelated' })
    expect(pressBack()).toBe(true)
    receive({ type: 'navigation-unloading', documentId: 'first' })
    expect(pressBack()).toBe(false)
    vi.runOnlyPendingTimers()
    expect(showAlert).not.toHaveBeenCalled()

    receive({ type: 'navigation-state', documentId: 'second', key: 'home' })
    expect(pressBack()).toBe(true)
    expect(injectJavaScript).toHaveBeenCalledTimes(2)
    reset()
    expect(pressBack()).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})

it('ignores iOS swipes started before the web document is ready', () => {
  vi.useFakeTimers()
  device.os = 'ios'
  try {
    const url = 'https://mobile-qa.example.test/'
    const injectJavaScript = vi.fn()
    const { gestureHandlers, onMessage, reset } = useDeviceNavigation(
      url,
      false,
      { current: { injectJavaScript } as unknown as WebView },
    )
    const touch = (pageX: number) =>
      ({
        nativeEvent: { pageX, pageY: 100, touches: [{ pageX, pageY: 100 }] },
      }) as unknown as GestureResponderEvent
    const {
      onStartShouldSetResponderCapture,
      onMoveShouldSetResponderCapture,
    } = gestureHandlers

    onStartShouldSetResponderCapture(touch(8))
    expect(onMoveShouldSetResponderCapture(touch(100))).toBe(false)
    vi.runAllTimers()
    expect(showAlert).not.toHaveBeenCalled()
    expect(injectJavaScript).not.toHaveBeenCalled()

    onMessage({
      nativeEvent: {
        url,
        data: encodeWebNavigationMessage({
          type: 'navigation-state',
          documentId: 'loaded-document',
          key: 'today',
        }),
      },
    } as WebViewMessageEvent)
    expect(onMoveShouldSetResponderCapture(touch(100))).toBe(false)

    onStartShouldSetResponderCapture(touch(8))
    expect(onMoveShouldSetResponderCapture(touch(100))).toBe(true)
    gestureHandlers.onResponderGrant(touch(100))
    gestureHandlers.onResponderRelease(touch(100))
    expect(injectJavaScript).toHaveBeenCalledOnce()
    expect(injectJavaScript.mock.lastCall?.[0]).toContain(
      '"documentId":"loaded-document"',
    )

    reset()
    onStartShouldSetResponderCapture(touch(8))
    expect(onMoveShouldSetResponderCapture(touch(100))).toBe(false)
    vi.runAllTimers()
    expect(showAlert).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
  }
})

it.each([
  ['ios', 2],
  ['android', 0],
] as const)(
  'invalidates only the preview when the effective scale changes on %s',
  (os, clears) => {
    device.os = os
    const injectJavaScript = vi.fn()
    const view = { current: { injectJavaScript } as unknown as WebView }
    const RenderAtScale = (fontScale: number) => {
      refs.index = 0
      device.fontScale = fontScale
      return useDeviceNavigation('https://mobile-qa.example.test/', false, view)
    }

    const route = { documentId: 'doc', key: 'detail' }
    RenderAtScale(1).onMessage({
      nativeEvent: {
        url: 'https://mobile-qa.example.test/',
        data: encodeWebNavigationMessage({
          type: 'navigation-state',
          ...route,
        }),
      },
    } as WebViewMessageEvent)
    RenderAtScale(0.9)
    expect(clearPreview).not.toHaveBeenCalled()
    RenderAtScale(1.35)
    RenderAtScale(1.35)
    const { getCurrentLocation } = RenderAtScale(1)

    expect(clearPreview).toHaveBeenCalledTimes(clears)
    expect(getCurrentLocation()).toMatchObject(route)
    expect(resetPreview).not.toHaveBeenCalled()
    expect(injectJavaScript).not.toHaveBeenCalled()
  },
)
