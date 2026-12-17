import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppAppleLoginError } from '../features/auth/appAuthApi'
import type { AppAuthResult } from '../features/auth/appAuthSession'
import { nativeAppAuth } from '../features/auth/nativeAppAuth'
import { useAppAuthBridge } from './useAppAuthBridge'

const capabilities = vi.hoisted(() => ({ apple: false }))
vi.mock('react', () => ({
  useRef: (initial: unknown) => ({ current: initial }),
}))

vi.mock('../features/auth/nativeAppAuth', () => ({
  get appleLoginAvailable() {
    return capabilities.apple
  },
  nativeAppAuth: {
    restore: vi.fn(),
    restoreAppleOnboarding: vi.fn(),
    logout: vi.fn(),
    loginWithApple: vi.fn(),
    requestAppleOnboarding: vi.fn(),
  },
}))

const webUrl = 'https://mobile-qa.example.test/'
const requestId = '12345678-1234-1234-1234-123456789abc'

const messageFrom = (
  url: string,
  action = 'restore',
  resumeAppleOnboarding?: boolean,
  request?: object,
) =>
  ({
    nativeEvent: {
      url,
      data: JSON.stringify({
        channel: 'hashi-app-auth-v1',
        id: requestId,
        action,
        resumeAppleOnboarding,
        request,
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
    capabilities.apple = false
    vi.mocked(nativeAppAuth.loginWithApple).mockReset()
    vi.mocked(nativeAppAuth.restoreAppleOnboarding).mockReset()
    vi.mocked(nativeAppAuth.requestAppleOnboarding).mockReset()
  })

  it('requires both the Apple capability and the trusted WebView origin', async () => {
    const bridge = useAppAuthBridge(webUrl)
    bridge.ref.current = createView().view
    const apple = vi.mocked(nativeAppAuth.loginWithApple)
    bridge.onMessage(messageFrom(webUrl, 'login-apple'))
    expect(apple).not.toHaveBeenCalled()
    capabilities.apple = true
    bridge.onMessage(messageFrom('https://other.example.test', 'login-apple'))
    expect(apple).not.toHaveBeenCalled()
    apple.mockResolvedValue({ status: 'cancelled' })
    bridge.onMessage(messageFrom(webUrl, 'login-apple'))
    expect(apple).toHaveBeenCalledOnce()
  })

  it('returns only a known Apple failure reason to the requesting WebView', async () => {
    capabilities.apple = true
    const bridge = useAppAuthBridge(webUrl)
    const { view, injectJavaScript } = createView()
    bridge.ref.current = view
    const error = new AppAppleLoginError('device-limit')
    error.message = 'private diagnostic'
    vi.mocked(nativeAppAuth.loginWithApple).mockRejectedValue(error)

    bridge.onMessage(messageFrom(webUrl, 'login-apple'))
    await vi.waitFor(() => expect(injectJavaScript).toHaveBeenCalledOnce())

    const script = injectJavaScript.mock.calls[0][0]
    expect(script).toContain(
      JSON.stringify({
        id: requestId,
        status: 'apple-error',
        reason: 'device-limit',
      }),
    )
    expect(script).not.toContain('private diagnostic')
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

  it('restores Apple onboarding only for an opted-in profile WebView', async () => {
    capabilities.apple = true
    const bridge = useAppAuthBridge(webUrl)
    const { view, injectJavaScript } = createView()
    bridge.ref.current = view
    restore.mockResolvedValue({ status: 'signed-out' })
    const resume = vi.mocked(nativeAppAuth.restoreAppleOnboarding)
    resume.mockResolvedValue({ status: 'apple-onboarding' })

    bridge.onMessage(messageFrom(webUrl, 'restore', true))
    bridge.onMessage(messageFrom(`${webUrl}profile/new`))
    expect(resume).not.toHaveBeenCalled()
    bridge.onMessage(messageFrom(`${webUrl}profile/new`, 'restore', true))

    await vi.waitFor(() => expect(injectJavaScript).toHaveBeenCalledTimes(3))
    expect(resume).toHaveBeenCalledOnce()
    const onboardingScript = injectJavaScript.mock.calls.find(([script]) =>
      script.includes(
        JSON.stringify({ id: requestId, status: 'apple-onboarding' }),
      ),
    )?.[0]
    expect(onboardingScript).toBeDefined()
    expect(onboardingScript).toMatch(
      /location\.pathname\s*===\s*"\/profile\/new"/,
    )
  })

  it('only forwards allowed Apple signup requests from the trusted profile page', async () => {
    capabilities.apple = true
    const bridge = useAppAuthBridge(webUrl)
    const { view, injectJavaScript } = createView()
    bridge.ref.current = view
    const send = vi.mocked(nativeAppAuth.requestAppleOnboarding)
    const action = 'apple-onboarding-request'
    const request = { operation: 'availability', body: { nickname: 'HASHI' } }
    bridge.onMessage(messageFrom(webUrl, action, undefined, request))
    bridge.onMessage(
      messageFrom(
        'https://other.example.test/profile/new',
        action,
        undefined,
        request,
      ),
    )
    bridge.onMessage(
      messageFrom(`${webUrl}profile/new`, action, undefined, {
        ...request,
        operation: 'arbitrary',
      }),
    )
    expect(send).not.toHaveBeenCalled()

    send.mockResolvedValue({
      status: 'onboarding-response',
      httpStatus: 200,
      body: { success: true },
    })
    bridge.onMessage(
      messageFrom(`${webUrl}profile/new`, action, undefined, request),
    )
    await vi.waitFor(() => expect(injectJavaScript).toHaveBeenCalledOnce())
    expect(send).toHaveBeenCalledExactlyOnceWith(
      request,
      expect.any(AbortSignal),
    )
    expect(injectJavaScript.mock.calls[0][0]).toContain(
      'location.pathname === "/profile/new"',
    )
  })

  it('cancels the in-flight nickname check and does not inject its late result', async () => {
    capabilities.apple = true
    const bridge = useAppAuthBridge(webUrl)
    const { view, injectJavaScript } = createView()
    bridge.ref.current = view
    const pending = Promise.withResolvers<AppAuthResult>()
    const send = vi.mocked(nativeAppAuth.requestAppleOnboarding)
    send.mockReturnValueOnce(pending.promise)
    const route = `${webUrl}profile/new`
    bridge.onMessage(
      messageFrom(route, 'apple-onboarding-request', undefined, {
        operation: 'availability',
        body: { nickname: 'old' },
      }),
    )
    const signal = send.mock.calls[0][1]
    bridge.onMessage(messageFrom(route, 'cancel-apple-onboarding-request'))
    expect(signal?.aborted).toBe(true)
    pending.resolve({
      status: 'onboarding-response',
      httpStatus: 200,
      body: {},
    })
    await pending.promise
    expect(injectJavaScript).not.toHaveBeenCalled()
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

  it('runs logout cleanup only for a trusted logout without dropping the reply', async () => {
    const bridge = useAppAuthBridge(webUrl)
    const { view, injectJavaScript } = createView()
    bridge.ref.current = view
    const pending = Promise.withResolvers<AppAuthResult>()
    vi.mocked(nativeAppAuth.logout).mockReturnValueOnce(pending.promise)
    const onLogout = vi.fn()
    restore.mockResolvedValue({ status: 'signed-out' })

    bridge.onMessage(messageFrom(webUrl, 'restore'), onLogout)
    await Promise.resolve()
    expect(onLogout).not.toHaveBeenCalled()
    injectJavaScript.mockClear()

    bridge.onMessage(
      messageFrom('https://other.example.test/', 'logout'),
      onLogout,
    )
    expect(onLogout).not.toHaveBeenCalled()

    bridge.onMessage(messageFrom(webUrl, 'logout'), onLogout)
    expect(onLogout).toHaveBeenCalledOnce()
    expect(injectJavaScript).not.toHaveBeenCalled()
    pending.resolve({ status: 'signed-out' })
    await vi.waitFor(() =>
      expect(injectJavaScript).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining(
          JSON.stringify({ id: requestId, status: 'signed-out' }),
        ),
      ),
    )
  })
})
