import { encodeWebNavigationMessage } from '@hashi/mobile-webview-protocol'
import type { GestureResponderEvent } from 'react-native'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import { expect, it, vi } from 'vitest'

import { useDeviceNavigation } from './useDeviceNavigation'

const { addBackListener, platform, showAlert } = vi.hoisted(() => ({
  addBackListener: vi.fn<
    (event: string, listener: () => boolean) => { remove: () => void }
  >(() => ({
    remove: vi.fn(),
  })),
  platform: { OS: 'android' },
  showAlert: vi.fn(),
}))

vi.mock('react', () => ({
  useRef: (current: unknown) => ({ current }),
  useState: (value: unknown) => [
    typeof value === 'function' ? value() : value,
    vi.fn(),
  ],
  useCallback: (callback: unknown) => callback,
  useEffect: (effect: () => void) => effect(),
}))

vi.mock('react-native', () => ({
  AccessibilityInfo: {
    addEventListener: () => ({ remove: vi.fn() }),
    isReduceMotionEnabled: async () => true,
  },
  Alert: { alert: showAlert },
  BackHandler: { addEventListener: addBackListener },
  Platform: platform,
  useWindowDimensions: () => ({ width: 400 }),
}))

vi.mock('./useBackPreview', () => ({
  useBackPreview: () => ({ clearScene: vi.fn(), reset: vi.fn() }),
}))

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
  platform.OS = 'ios'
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
    platform.OS = 'android'
    vi.useRealTimers()
  }
})
