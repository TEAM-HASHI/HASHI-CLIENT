import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AppAuthResult } from '../features/auth/appAuthSession'
import { nativeAppAuth } from '../features/auth/nativeAppAuth'
import { useAppAuthBridge } from './useAppAuthBridge'

vi.mock('react', () => ({
  useRef: () => ({ current: null }),
}))

vi.mock('../features/auth/nativeAppAuth', () => ({
  nativeAppAuth: { restore: vi.fn(), logout: vi.fn() },
}))

const webUrl = 'https://mobile-qa.example.test/'
const requestId = '12345678-1234-1234-1234-123456789abc'

const messageFrom = (url: string, action = 'restore') =>
  ({
    nativeEvent: {
      url,
      data: JSON.stringify({
        channel: 'hashi-app-auth-v1',
        id: requestId,
        action,
      }),
    },
  }) as WebViewMessageEvent

const createView = () => {
  const injectJavaScript = vi.fn<WebView['injectJavaScript']>()
  return { view: { injectJavaScript } as unknown as WebView, injectJavaScript }
}

describe('WebView app auth bridge', () => {
  const restore = vi.mocked(nativeAppAuth.restore)

  beforeEach(() => {
    restore.mockReset()
  })

  it('only processes auth messages from the configured web origin', async () => {
    const bridge = useAppAuthBridge(webUrl)
    const { view, injectJavaScript } = createView()
    restore.mockResolvedValue({ status: 'signed-out' })
    bridge.ref.current = view

    bridge.onMessage(messageFrom('https://mobile-dev.example.test/'))

    expect(restore).not.toHaveBeenCalled()
    expect(injectJavaScript).not.toHaveBeenCalled()

    bridge.onMessage(messageFrom(`${webUrl}mypage`))
    await Promise.resolve()

    expect(restore).toHaveBeenCalledOnce()
    expect(injectJavaScript).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining(
        JSON.stringify({ id: requestId, status: 'signed-out' }),
      ),
    )
  })

  it('discards a pending auth reply when its WebView has been replaced', async () => {
    const bridge = useAppAuthBridge(webUrl)
    const oldView = createView()
    const newView = createView()
    const pending = Promise.withResolvers<AppAuthResult>()
    restore.mockReturnValueOnce(pending.promise)
    bridge.ref.current = oldView.view

    bridge.onMessage(messageFrom(webUrl))
    expect(restore).toHaveBeenCalledOnce()
    bridge.ref.current = newView.view
    pending.resolve({ status: 'signed-out' })
    await pending.promise

    expect(oldView.injectJavaScript).not.toHaveBeenCalled()
    expect(newView.injectJavaScript).not.toHaveBeenCalled()
  })

  it('clears private previews only for an accepted logout request', async () => {
    const bridge = useAppAuthBridge(webUrl)
    bridge.ref.current = createView().view
    vi.mocked(nativeAppAuth.logout).mockResolvedValue({ status: 'signed-out' })
    const clearPreviews = vi.fn()

    bridge.onMessage(
      messageFrom('https://other.example.test/', 'logout'),
      clearPreviews,
    )
    expect(clearPreviews).not.toHaveBeenCalled()

    bridge.onMessage(messageFrom(webUrl, 'logout'), clearPreviews)
    await Promise.resolve()

    expect(clearPreviews).toHaveBeenCalledOnce()
  })
})
