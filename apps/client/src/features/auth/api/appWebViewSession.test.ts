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

  it('exchanges the WebView code with credentials before requesting web reissue', async () => {
    await expect(requestAppWebViewSession('login')).resolves.toEqual({
      status: 'authenticated',
      accessToken: 'web-access',
      subjectId: 42,
    })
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
  })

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
})
