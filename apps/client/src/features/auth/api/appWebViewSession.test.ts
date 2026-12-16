import { beforeEach, describe, expect, it, vi } from 'vitest'

import { requestAppWebViewSession } from '@/features/auth/api/appWebViewSession'
import { getAuthMe } from '@/features/auth/api/getAuthMe'
import { requestSuccessResponse } from '@/shared/api/request'
import { requestTokenReissue } from '@/shared/api/requestTokenReissue'
import { requestAppAuth } from '@/shared/auth/appAuthChannel'
import { clearAuthSession } from '@/shared/auth/authSession'

vi.mock('@/features/auth/api/getAuthMe', () => ({ getAuthMe: vi.fn() }))
vi.mock('@/shared/api/request', () => ({ requestSuccessResponse: vi.fn() }))
vi.mock('@/shared/api/requestTokenReissue', () => ({
  requestTokenReissue: vi.fn(),
}))
vi.mock('@/shared/auth/appAuthChannel', () => ({ requestAppAuth: vi.fn() }))

describe('app WebView login', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    clearAuthSession()
    vi.mocked(requestAppAuth).mockResolvedValue({
      status: 'exchange',
      code: 'one-time-code',
      codeVerifier: 'verifier',
    })
    vi.mocked(requestTokenReissue).mockResolvedValue({
      accessToken: 'web-access',
    })
    vi.mocked(getAuthMe).mockResolvedValue({ role: 'USER', subjectId: 42 })
  })

  it.each(['login', 'login-apple'] as const)(
    'uses the same WebView exchange and reissue for %s',
    async (action) => {
      await expect(requestAppWebViewSession(action)).resolves.toEqual({
        status: 'authenticated',
        accessToken: 'web-access',
        subjectId: 42,
      })
      expect(requestAppAuth).toHaveBeenCalledExactlyOnceWith(action)
      expect(requestSuccessResponse).toHaveBeenCalledWith(
        'api/v1/auth/webview/exchange',
        {
          method: 'post',
          credentials: 'include',
          json: { code: 'one-time-code', codeVerifier: 'verifier' },
        },
      )
      expect(
        vi.mocked(requestTokenReissue).mock.invocationCallOrder[0],
      ).toBeGreaterThan(
        vi.mocked(requestSuccessResponse).mock.invocationCallOrder[0],
      )
      expect(getAuthMe).toHaveBeenCalledWith('web-access')
    },
  )

  it('does not reissue if the local session ended during the exchange', async () => {
    vi.mocked(requestSuccessResponse).mockImplementation(async () => {
      clearAuthSession()
      return { success: true, code: 'ok', message: '', data: null }
    })
    await expect(requestAppWebViewSession('restore')).resolves.toEqual({
      status: 'signed-out',
    })
    expect(requestTokenReissue).not.toHaveBeenCalled()
  })

  it('carries review mode through the existing WebView exchange on restore', async () => {
    vi.mocked(requestAppAuth).mockResolvedValue({
      status: 'exchange',
      code: 'review-code',
      codeVerifier: 'verifier',
      review: true,
    })
    await expect(requestAppWebViewSession('restore')).resolves.toEqual({
      status: 'authenticated',
      accessToken: 'web-access',
      subjectId: 42,
      review: true,
    })
  })

  it('keeps the user signed out when Apple rejects the login before exchange', async () => {
    vi.mocked(requestAppAuth).mockResolvedValue({
      status: 'apple-error',
      reason: 'route-unavailable',
    })

    await expect(requestAppWebViewSession('login-apple')).resolves.toEqual({
      status: 'apple-error',
      reason: 'route-unavailable',
    })
    expect(requestSuccessResponse).not.toHaveBeenCalled()
    expect(requestTokenReissue).not.toHaveBeenCalled()
  })
})
