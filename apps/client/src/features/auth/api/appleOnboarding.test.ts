import { showToast } from '@hashi/hds-ui'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { getAuthMe } from '@/features/auth/api/getAuthMe'
import { checkProfileAvailability } from '@/features/profile/api/checkProfileAvailability'
import {
  confirmPhoneChallenge,
  issuePhoneChallenge,
} from '@/features/profile/api/profilePhoneVerification'
import { requestOnboarding } from '@/pages/profileNew/api/requestOnboarding'
import { apiClient } from '@/shared/api/apiClient'
import { requestTokenReissue } from '@/shared/api/requestTokenReissue'
import {
  clearAuthSession,
  getAuthSessionStatus,
  setOnboardingSession,
} from '@/shared/auth/authSession'

vi.mock('@hashi/hds-ui', () => ({ showToast: vi.fn() }))
vi.mock('@/features/auth/api/getAuthMe', () => ({ getAuthMe: vi.fn() }))
vi.mock('@/shared/api/apiClient', () => ({ apiClient: vi.fn() }))
vi.mock('@/shared/api/requestTokenReissue', () => ({
  requestTokenReissue: vi.fn(),
}))

const installBridge = (reply: (message: { action: string }) => object) => {
  const postMessage = vi.fn((message: string) => {
    const decoded = JSON.parse(message)
    window.dispatchEvent(
      new CustomEvent('hashi-app-auth-v1', {
        detail: { id: decoded.id, ...reply(decoded) },
      }),
    )
  })
  vi.stubGlobal('ReactNativeWebView', { postMessage })
  return postMessage
}

const checkNickname = () =>
  checkProfileAvailability('nickname', '백전1', new AbortController().signal)

const phone = '01012345678'
const challengeId = '12345678-1234-1234-1234-123456789abc'
const challenge = {
  challengeId,
  recipient: '1666-3538',
  text: 'HASHI',
  expiresInSeconds: 300,
}

beforeEach(() => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
    'HASHIApp/1 HASHIAppleAuth/1 HASHIAppleOnboarding/1',
  )
  setOnboardingSession('apple')
})

afterEach(() => {
  clearAuthSession()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.resetAllMocks()
})

it('checks an Apple signup nickname through the native session instead of web cookies', async () => {
  const postMessage = installBridge(() => ({
    status: 'onboarding-response',
    httpStatus: 200,
    body: {
      success: true,
      code: 'USER-200',
      message: 'ok',
      data: { nickname: { available: true } },
    },
  }))
  await expect(checkNickname()).resolves.toEqual({ available: true })
  expect(postMessage).toHaveBeenCalledOnce()
  expect(JSON.parse(postMessage.mock.lastCall![0])).toMatchObject({
    action: 'apple-onboarding-request',
    request: { operation: 'availability', body: { nickname: '백전1' } },
  })
  expect(apiClient).not.toHaveBeenCalled()
})

it('does not replace the web signup session with a member refresh on a phone availability 401', async () => {
  setOnboardingSession()
  vi.mocked(apiClient).mockResolvedValueOnce(
    new Response(null, { status: 401 }),
  )

  await expect(
    checkProfileAvailability('phone', phone, new AbortController().signal),
  ).rejects.toMatchObject({ status: 401 })
  expect(apiClient).toHaveBeenCalledExactlyOnceWith(
    'api/v1/users/availability',
    expect.objectContaining({
      credentials: 'include',
      json: { phone },
    }),
  )
  expect(requestTokenReissue).not.toHaveBeenCalled()
  expect(getAuthSessionStatus()).toBe('onboarding')
})

it('issues and confirms an Apple onboarding phone challenge without web cookies', async () => {
  let response: typeof challenge | { verified: boolean } = challenge
  const postMessage = installBridge(() => ({
    status: 'onboarding-response',
    httpStatus: 200,
    body: { success: true, code: 'OK', message: 'ok', data: response },
  }))
  const { signal } = new AbortController()

  await expect(
    issuePhoneChallenge('onboarding', phone, signal),
  ).resolves.toEqual({
    ...challenge,
    recipient: '16663538',
  })
  response = { verified: true }
  await expect(
    confirmPhoneChallenge('onboarding', phone, challengeId, signal),
  ).resolves.toBe(true)

  expect(
    postMessage.mock.calls.map(([message]) => JSON.parse(message).request),
  ).toEqual([
    { operation: 'issuePhoneChallenge', body: { phone } },
    { operation: 'confirmPhoneChallenge', body: { phone, challengeId } },
  ])
  expect(apiClient).not.toHaveBeenCalled()
})

it.each([
  { status: 'signed-out' },
  { status: 'apple-onboarding-expired' },
  { status: 'onboarding-response', httpStatus: 401, body: {} },
])(
  'ends the Apple signup session and prompts reauthentication for %j',
  async (reply) => {
    installBridge(() => reply)
    await expect(checkNickname()).rejects.toMatchObject({ status: 401 })
    expect(getAuthSessionStatus()).toBe('unauthenticated')
    expect(showToast).toHaveBeenCalledExactlyOnceWith({
      children: expect.stringContaining('Apple로 다시 로그인'),
    })
    expect(requestTokenReissue).not.toHaveBeenCalled()
  },
)

it('keeps the signup session on a temporary failure', async () => {
  installBridge(() => ({
    status: 'onboarding-response',
    httpStatus: 503,
    body: {},
  }))
  await expect(checkNickname()).rejects.toMatchObject({ status: 503 })
  expect(getAuthSessionStatus()).toBe('onboarding')
  expect(showToast).not.toHaveBeenCalled()
})

it('sends cancellation for a stale check using the same bridge request ID', async () => {
  const postMessage = vi.fn<(message: string) => void>()
  vi.stubGlobal('ReactNativeWebView', { postMessage })
  const controller = new AbortController()
  const checking = checkProfileAvailability(
    'nickname',
    'old',
    controller.signal,
  )
  controller.abort()
  await expect(checking).rejects.toMatchObject({ name: 'AbortError' })
  const messages = postMessage.mock.calls.map(([message]) =>
    JSON.parse(message),
  )
  expect(messages).toEqual([
    expect.objectContaining({ action: 'apple-onboarding-request' }),
    expect.objectContaining({
      action: 'cancel-apple-onboarding-request',
      id: messages[0].id,
    }),
  ])
  expect(getAuthSessionStatus()).toBe('onboarding')
})

it.each(['none', 'web-exchange', 'native-code'] as const)(
  'opens a signed-in WebView without submitting signup twice (first failure: %s)',
  async (failure) => {
    const retryExchange = failure !== 'none'
    const postMessage = installBridge(({ action }) =>
      failure === 'native-code' && action === 'apple-onboarding-request'
        ? { status: 'apple-onboarding-completed' }
        : {
            status: 'exchange',
            code: (action === 'restore' ? 'r' : 'a').repeat(43),
            codeVerifier: 'v'.repeat(43),
          },
    )
    if (failure === 'web-exchange')
      vi.mocked(apiClient).mockRejectedValueOnce(
        new Error('temporary exchange failure'),
      )
    vi.mocked(apiClient).mockResolvedValue(
      Response.json({ success: true, code: 'OK', message: 'ok', data: null }),
    )
    vi.mocked(requestTokenReissue).mockResolvedValue({
      accessToken: 'web-access',
    })
    vi.mocked(getAuthMe).mockResolvedValue({ role: 'USER', subjectId: 42 })
    const body = {
      nickname: 'HashiTest',
      birthDate: '1998-05-12',
      phone: '01012345678',
      email: 'hashi@example.com',
    }

    await expect(requestOnboarding(body)).resolves.toEqual({
      userId: 42,
      accessToken: 'web-access',
    })
    expect(
      postMessage.mock.calls.map(([message]) => {
        const { action, request } = JSON.parse(message)
        return { action, request }
      }),
    ).toEqual([
      {
        action: 'apple-onboarding-request',
        request: { operation: 'complete', body },
      },
      ...(retryExchange ? [{ action: 'restore', request: undefined }] : []),
    ])
    expect(apiClient).toHaveBeenLastCalledWith(
      'api/v1/auth/webview/exchange',
      expect.objectContaining({
        json: {
          code: (retryExchange ? 'r' : 'a').repeat(43),
          codeVerifier: 'v'.repeat(43),
        },
      }),
    )
    expect(getAuthMe).toHaveBeenCalledExactlyOnceWith('web-access')
  },
)

it('recovers WebView login on a second submit after both exchanges fail', async () => {
  const postMessage = installBridge(
    vi
      .fn()
      .mockReturnValueOnce({
        status: 'exchange',
        code: 'a'.repeat(43),
        codeVerifier: 'v'.repeat(43),
      })
      .mockReturnValueOnce({
        status: 'exchange',
        code: 'b'.repeat(43),
        codeVerifier: 'v'.repeat(43),
      })
      .mockReturnValueOnce({ status: 'apple-onboarding-completed' })
      .mockReturnValueOnce({
        status: 'exchange',
        code: 'c'.repeat(43),
        codeVerifier: 'v'.repeat(43),
      }),
  )
  vi.mocked(apiClient)
    .mockRejectedValueOnce(new Error('initial exchange failed'))
    .mockRejectedValueOnce(new Error('automatic recovery exchange failed'))
    .mockResolvedValueOnce(
      Response.json({ success: true, code: 'OK', message: 'ok', data: null }),
    )
  vi.mocked(requestTokenReissue).mockResolvedValue({
    accessToken: 'web-access',
  })
  vi.mocked(getAuthMe).mockResolvedValue({ role: 'USER', subjectId: 42 })
  const body = {
    nickname: 'HashiTest',
    birthDate: '1998-05-12',
    phone: '01012345678',
    email: 'hashi@example.com',
  }

  await expect(requestOnboarding(body)).rejects.toThrow(
    'automatic recovery exchange failed',
  )
  expect(getAuthSessionStatus()).toBe('onboarding')
  await expect(requestOnboarding(body)).resolves.toEqual({
    userId: 42,
    accessToken: 'web-access',
  })
  expect(
    postMessage.mock.calls.map(([message]) => JSON.parse(message).action),
  ).toEqual([
    'apple-onboarding-request',
    'restore',
    'apple-onboarding-request',
    'restore',
  ])
  expect(apiClient).toHaveBeenLastCalledWith(
    'api/v1/auth/webview/exchange',
    expect.objectContaining({
      json: { code: 'c'.repeat(43), codeVerifier: 'v'.repeat(43) },
    }),
  )
  expect(getAuthMe).toHaveBeenCalledExactlyOnceWith('web-access')
})
