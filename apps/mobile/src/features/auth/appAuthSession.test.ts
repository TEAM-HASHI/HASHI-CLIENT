import { afterEach, describe, expect, it, vi } from 'vitest'

import { createAppAuthApi, ReviewCredentialsRejected } from './appAuthApi'
import {
  AppSessionExpired,
  ReviewSessionAlreadyPresent,
  createAppAuthSession,
  type AppTokens,
} from './appAuthSession'

const deferred = <T>() => {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

const setup = (
  initialRefresh: string | null = 'refresh-old',
  onAuthenticated?: Parameters<
    typeof createAppAuthSession
  >[0]['onAuthenticated'],
) => {
  let stored = initialRefresh
  let logoutPending = false
  let pendingLogout: { refreshToken: string | null } | null = null
  const events: string[] = []
  const getKakaoAccessToken = vi.fn<() => Promise<string | null>>(
    async () => 'kakao-access',
  )
  const login = vi.fn(async () => ({
    registered: true as const,
    tokens: { accessToken: 'kakao-app-access', refreshToken: 'login-refresh' },
  }))
  const loginForReview = vi.fn(async () => ({
    accessToken: 'review-access',
    refreshToken: 'review-refresh',
  }))
  const getAppleAuthorizationCode = vi.fn<() => Promise<string | null>>(
    async () => 'apple-code',
  )
  const loginWithApple = vi.fn<
    NonNullable<Parameters<typeof createAppAuthSession>[0]['apple']>['login']
  >(async () => ({
    registered: true as const,
    tokens: { accessToken: 'apple-app-access', refreshToken: 'apple-refresh' },
  }))
  const canRestoreOnboarding = vi.fn<(token: string) => Promise<boolean>>(
    async () => true,
  )
  const reissue = vi.fn(async () => ({
    accessToken: 'app-access',
    refreshToken: 'refresh-new',
  }))
  const logout = vi.fn(async (token: string) => {
    events.push(`revoke:${token}`)
  })
  const issueCode = vi.fn<
    (accessToken: string, codeChallenge: string) => Promise<string>
  >(async () => 'code')
  const readRefresh = vi.fn(async () => stored)
  const writeRefresh = vi.fn(async (token: string) => {
    stored = token
  })
  const clearRefresh = vi.fn(async () => {
    stored = null
    events.push('clear')
  })
  const writeLogoutIntent = vi.fn(async (pending: boolean) => {
    logoutPending = pending
  })
  const readLogoutIntent = vi.fn(async () => logoutPending)
  const readPendingLogout = vi.fn(async () => pendingLogout)
  const writePendingLogout = vi.fn(
    async (pending: { refreshToken: string | null } | null) => {
      pendingLogout = pending
    },
  )
  const restart = (
    reissueSession: (refresh: string) => Promise<AppTokens> = reissue,
  ) =>
    createAppAuthSession({
      readRefresh,
      writeRefresh,
      clearRefresh,
      readLogoutIntent,
      writeLogoutIntent,
      readPendingLogout,
      writePendingLogout,
      getKakaoAccessToken,
      login,
      loginForReview,
      apple: {
        getAuthorizationCode: getAppleAuthorizationCode,
        login: loginWithApple,
        canRestoreOnboarding,
        requestOnboarding: createAppAuthApi('https://dev-api.hashi.kr')
          .requestOnboarding,
      },
      reissue: reissueSession,
      logout,
      issueCode,
      onAuthenticated,
      createProof: async () => ({
        codeChallenge: 'challenge',
        codeVerifier: 'verifier',
      }),
    })
  return {
    session: restart(),
    restart,
    readLogoutIntent,
    writeLogoutIntent,
    readPendingLogout,
    writePendingLogout,
    pendingLogout: () => pendingLogout,
    issueCode,
    login,
    loginForReview,
    loginWithApple,
    canRestoreOnboarding,
    getAppleAuthorizationCode,
    reissue,
    logout,
    events,
    getKakaoAccessToken,
    readRefresh,
    writeRefresh,
    clearRefresh,
    read: () => stored,
  }
}

it('clears a revoked withdrawal session so the same Apple account can start onboarding', async () => {
  const auth = setup('withdrawn-refresh')
  await auth.writePendingLogout({ refreshToken: 'withdrawn-refresh' })
  auth.logout.mockRejectedValue(new Error('Withdrawn token rejected'))
  auth.loginWithApple.mockResolvedValueOnce({
    registered: false,
    onboardingToken: 'fresh-signup',
  })

  await expect(
    auth.session.logout({ accountWithdrawn: true }),
  ).resolves.toEqual({
    status: 'signed-out',
  })
  expect(auth.read()).toBeNull()
  expect(auth.pendingLogout()).toBeNull()

  await expect(auth.restart().loginWithApple()).resolves.toEqual({
    status: 'unregistered',
    onboarding: { id: 1 },
  })
  expect(auth.getAppleAuthorizationCode).toHaveBeenCalledOnce()
  expect(auth.reissue).not.toHaveBeenCalled()
  expect(auth.logout).not.toHaveBeenCalled()
})

describe('review account', () => {
  it('stores and restores a regular member session after review sign-in', async () => {
    const notify = vi.fn(async () => undefined)
    const fixture = setup(null, notify)
    expect(await fixture.session.loginForReview('reviewer', 'password')).toBe(
      true,
    )
    expect(fixture.loginForReview).toHaveBeenCalledWith('reviewer', 'password')
    expect(fixture.issueCode).not.toHaveBeenCalled()
    expect(fixture.read()).toBe('review-refresh')
    const restarted = fixture.restart()
    await expect(restarted.restore()).resolves.toEqual({
      status: 'exchange',
      code: 'code',
      codeVerifier: 'verifier',
    })
    expect(fixture.reissue).toHaveBeenCalledWith('review-refresh')
    expect(notify).toHaveBeenCalledExactlyOnceWith(
      'app-access',
      expect.any(Function),
    )
    const bind = vi.fn()
    expect(await restarted.withAccessToken(bind)).toBe(true)
    expect(bind).toHaveBeenCalledExactlyOnceWith('app-access')
    await expect(restarted.logout()).resolves.toEqual({ status: 'signed-out' })
    expect(fixture.logout).toHaveBeenCalledWith('refresh-new')
  })

  it('restores the WebView session after review sign-in immediately after an app restart', async () => {
    const fixture = setup()
    await expect(fixture.session.logout()).resolves.toEqual({
      status: 'signed-out',
    })
    expect(fixture.read()).toBeNull()
    expect(fixture.pendingLogout()).toBeNull()
    expect(await fixture.readLogoutIntent()).toBe(true)

    const restarted = fixture.restart()
    await expect(
      restarted.loginForReview('reviewer', 'password'),
    ).resolves.toBe(true)
    expect(await fixture.readLogoutIntent()).toBe(false)
    await expect(restarted.restore()).resolves.toEqual({
      status: 'exchange',
      code: 'code',
      codeVerifier: 'verifier',
    })
    expect(fixture.reissue).toHaveBeenCalledWith('review-refresh')
    expect(fixture.issueCode).toHaveBeenCalledWith('app-access', 'challenge')
  })

  it('keeps the logout intent when review sign-in fails', async () => {
    const fixture = setup(null)
    await fixture.writeLogoutIntent(true)
    fixture.loginForReview.mockRejectedValueOnce(
      new Error('Invalid credentials'),
    )

    await expect(
      fixture.session.loginForReview('reviewer', 'password'),
    ).rejects.toThrow('Invalid credentials')
    expect(fixture.writeLogoutIntent).not.toHaveBeenCalledWith(false)
    expect(fixture.writeRefresh).not.toHaveBeenCalled()
  })

  it('does not sign in for review while logout is incomplete', async () => {
    const fixture = setup(null)
    await fixture.writePendingLogout({ refreshToken: 'pending-refresh' })

    await expect(
      fixture.session.loginForReview('reviewer', 'password'),
    ).rejects.toBeInstanceOf(ReviewSessionAlreadyPresent)
    expect(fixture.loginForReview).not.toHaveBeenCalled()
    expect(fixture.pendingLogout()).toEqual({ refreshToken: 'pending-refresh' })
  })

  it('does not replace an existing session or call the review endpoint', async () => {
    const fixture = setup()
    await expect(
      fixture.session.loginForReview('reviewer', 'password'),
    ).rejects.toBeInstanceOf(ReviewSessionAlreadyPresent)
    expect(fixture.loginForReview).not.toHaveBeenCalled()
    expect(fixture.read()).toBe('refresh-old')
  })

  it('revokes a late review login response instead of saving it after logout', async () => {
    const fixture = setup(null)
    const late = deferred<AppTokens>()
    fixture.loginForReview.mockReturnValueOnce(late.promise)
    const login = fixture.session.loginForReview('reviewer', 'password')
    await vi.waitFor(() =>
      expect(fixture.loginForReview).toHaveBeenCalledOnce(),
    )
    const logout = fixture.session.logout()
    late.resolve({ accessToken: 'review-access', refreshToken: 'late-review' })
    await expect(login).resolves.toBe(false)
    await expect(logout).resolves.toEqual({ status: 'signed-out' })
    expect(fixture.writeRefresh).not.toHaveBeenCalled()
    expect(fixture.logout).toHaveBeenCalledExactlyOnceWith('late-review')
  })

  it('posts credentials only to the review endpoint and classifies AUTH-009', async () => {
    const send = vi.fn(async () =>
      Response.json(
        { success: false, code: 'AUTH-009', data: null },
        { status: 401 },
      ),
    )
    vi.stubGlobal('fetch', send)
    const api = createAppAuthApi('https://dev-api.hashi.kr')
    await expect(
      api.loginForReview('reviewer', 'password'),
    ).rejects.toBeInstanceOf(ReviewCredentialsRejected)
    expect(send).toHaveBeenCalledExactlyOnceWith(
      new URL('https://dev-api.hashi.kr/api/v1/auth/app/review/login'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ loginId: 'reviewer', password: 'password' }),
        credentials: 'omit',
        redirect: 'error',
      }),
    )
  })
})

describe('authenticated device binding retry', () => {
  it('returns a one-time WebView code without waiting for optional device work', async () => {
    const pending = deferred<void>()
    const notify = vi.fn(() => pending.promise)
    const { session } = setup('refresh-old', notify)
    let delivered = false
    const restore = session.restore().then((result) => {
      delivered = true
      return result
    })
    try {
      await vi.waitFor(() => expect(notify).toHaveBeenCalledOnce())
      await vi.waitFor(() => expect(delivered).toBe(true))
      expect((await restore).status).toBe('exchange')
    } finally {
      pending.resolve(undefined)
    }
  })
  it('uses a freshly rotated session without issuing an unused WebView code', async () => {
    const { session, reissue, issueCode } = setup()
    const bind = vi.fn<(access: string) => Promise<void>>(async () => undefined)
    expect(await session.withAccessToken(bind)).toBe(true)
    expect(reissue).toHaveBeenCalledWith('refresh-old')
    expect(bind).toHaveBeenCalledExactlyOnceWith('app-access')
    expect(issueCode).not.toHaveBeenCalled()
  })

  it('does not start native login or device binding for a guest', async () => {
    const { session, getKakaoAccessToken, reissue } = setup(null)
    const bind = vi.fn()
    expect(await session.withAccessToken(bind)).toBe(false)
    expect(bind).not.toHaveBeenCalled()
    expect(reissue).not.toHaveBeenCalled()
    expect(getKakaoAccessToken).not.toHaveBeenCalled()
  })

  it('ignores a session refresh completed after logout was requested', async () => {
    const { session, reissue } = setup()
    const pending = deferred<AppTokens>()
    reissue.mockReturnValueOnce(pending.promise)
    const bind = vi.fn()
    const retry = session.withAccessToken(bind)
    await vi.waitFor(() => expect(reissue).toHaveBeenCalledOnce())
    const logout = session.logout()
    pending.resolve({
      accessToken: 'late-access',
      refreshToken: 'late-refresh',
    })
    expect(await retry).toBe(false)
    await logout
    expect(bind).not.toHaveBeenCalled()
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('app auth session', () => {
  it('cancels Apple sign-in, then exchanges a successful retry and uses the common session lifecycle', async () => {
    const auth = setup(null)
    auth.getAppleAuthorizationCode.mockResolvedValueOnce(null)
    await expect(auth.session.loginWithApple()).resolves.toEqual({
      status: 'cancelled',
    })
    expect(auth.loginWithApple).not.toHaveBeenCalled()

    await expect(auth.session.loginWithApple()).resolves.toMatchObject({
      status: 'exchange',
    })
    expect(auth.loginWithApple).toHaveBeenCalledExactlyOnceWith('apple-code')
    expect(auth.issueCode).toHaveBeenCalledWith('apple-app-access', 'challenge')
    expect(auth.login).not.toHaveBeenCalled()

    const restarted = auth.restart()
    await expect(restarted.restore()).resolves.toMatchObject({
      status: 'exchange',
    })
    expect(auth.reissue).toHaveBeenCalledWith('apple-refresh')
    await expect(restarted.logout()).resolves.toEqual({ status: 'signed-out' })
    expect(auth.logout).toHaveBeenCalledWith('refresh-new')
    expect(auth.read()).toBeNull()
  })

  it('sends only the one-time code to Apple login and validates onboarding with the bearer', async () => {
    const fetch = vi.fn(async () =>
      Response.json({
        success: true,
        data: {
          registered: false,
          tokens: null,
          onboardingToken: 'signup-only',
        },
      }),
    )
    vi.stubGlobal('fetch', fetch)
    const api = createAppAuthApi('https://dev-api.hashi.kr')
    await expect(api.loginWithApple('one-time-code')).resolves.toEqual({
      registered: false,
      onboardingToken: 'signup-only',
    })
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      new URL('https://dev-api.hashi.kr/api/v1/auth/app/apple/login'),
      expect.objectContaining({
        method: 'POST',
        credentials: 'omit',
        body: JSON.stringify({ authorizationCode: 'one-time-code' }),
      }),
    )
    fetch.mockResolvedValueOnce(
      Response.json({ success: true, data: { role: 'ONBOARDING' } }),
    )
    await expect(api.canRestoreAppleOnboarding('signup-only')).resolves.toBe(
      true,
    )
    expect(fetch).toHaveBeenLastCalledWith(
      new URL('https://dev-api.hashi.kr/api/v1/auth/me'),
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer signup-only',
        }),
        credentials: 'omit',
        redirect: 'error',
      }),
    )
    fetch.mockResolvedValueOnce(new Response(null, { status: 401 }))
    await expect(api.canRestoreAppleOnboarding('signup-only')).resolves.toBe(
      false,
    )
  })

  it('rejects Apple signup responses without an onboarding token', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          success: true,
          data: { registered: false },
        }),
      ),
    )
    const api = createAppAuthApi('https://dev-api.hashi.kr')
    await expect(api.loginWithApple('apple-code')).rejects.toMatchObject({
      reason: 'app-session-rejected',
    })
  })

  it('keeps the onboarding token only in memory and retries temporary verification failures', async () => {
    const auth = setup(null)
    auth.loginWithApple.mockResolvedValueOnce({
      registered: false,
      onboardingToken: 'signup-only',
    })
    await expect(auth.session.loginWithApple()).resolves.toEqual({
      status: 'unregistered',
      onboarding: { id: 1 },
    })
    expect(auth.writeRefresh).not.toHaveBeenCalled()
    await expect(auth.restart().restoreAppleOnboarding()).resolves.toBeNull()

    auth.canRestoreOnboarding.mockRejectedValueOnce(
      new Error('temporary failure'),
    )
    await expect(auth.session.restoreAppleOnboarding()).rejects.toThrow(
      'temporary failure',
    )
    await expect(auth.session.restoreAppleOnboarding()).resolves.toEqual({
      status: 'apple-onboarding',
      onboarding: { id: 1 },
    })
    expect(auth.canRestoreOnboarding).toHaveBeenLastCalledWith('signup-only')
    expect(auth.issueCode).not.toHaveBeenCalled()

    auth.canRestoreOnboarding.mockResolvedValueOnce(false)
    await expect(auth.session.restoreAppleOnboarding()).resolves.toEqual({
      status: 'apple-onboarding-expired',
    })
    await expect(auth.session.restoreAppleOnboarding()).resolves.toBeNull()
    expect(auth.canRestoreOnboarding).toHaveBeenCalledTimes(3)
  })

  it('restores the draft and server-backed SMS state only for the same Apple session', async () => {
    const auth = setup(null)
    const draft = {
      nickname: 'Draft',
      birthDate: '19980512',
      phoneNumber: '010-1234-5678',
      englishName: 'Hashi',
      email: 'draft@example.com',
      inviteCode: '',
    }
    const phone = '01012345678'
    const challengeId = '12345678-1234-1234-1234-123456789abc'
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          data: { challengeId, expiresInSeconds: 300 },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({ success: true, data: { verified: true } }),
      )
    vi.stubGlobal('fetch', fetch)
    auth.loginWithApple.mockResolvedValue({
      registered: false,
      onboardingToken: 'signup-only',
    })
    await auth.session.loginWithApple()
    auth.session.saveAppleOnboardingDraft(1, draft)
    await auth.session.requestAppleOnboarding({
      operation: 'issuePhoneChallenge',
      body: { phone },
    })
    await expect(auth.session.restoreAppleOnboarding()).resolves.toEqual({
      status: 'apple-onboarding',
      onboarding: {
        id: 1,
        draft,
        phone: {
          phase: 'issued',
          phone,
          challengeId,
          expiresAt: expect.any(Number),
        },
      },
    })
    await auth.session.requestAppleOnboarding({
      operation: 'confirmPhoneChallenge',
      body: { phone, challengeId },
    })
    await expect(auth.session.restoreAppleOnboarding()).resolves.toMatchObject({
      onboarding: { phone: { phase: 'verified', phone } },
    })
    const edited = { ...draft, phoneNumber: '01087654321' }
    auth.session.saveAppleOnboardingDraft(1, edited)
    await expect(auth.session.restoreAppleOnboarding()).resolves.toEqual({
      status: 'apple-onboarding',
      onboarding: { id: 1, draft: edited },
    })
    await auth.session.loginWithApple()
    auth.session.saveAppleOnboardingDraft(1, draft)
    await expect(auth.session.restoreAppleOnboarding()).resolves.toEqual({
      status: 'apple-onboarding',
      onboarding: { id: 2 },
    })
    await auth.session.logout()
    await expect(auth.session.restoreAppleOnboarding()).resolves.toBeNull()
  })

  it('checks the nickname with the fresh Apple onboarding token without browser cookies', async () => {
    const auth = setup(null)
    const body = { success: true, data: { nickname: { available: true } } }
    const fetch = vi.fn(async () => Response.json(body))
    vi.stubGlobal('fetch', fetch)
    auth.loginWithApple.mockResolvedValueOnce({
      registered: false,
      onboardingToken: 'fresh-apple-signup',
    })
    await auth.session.loginWithApple()
    await expect(
      auth.session.requestAppleOnboarding({
        operation: 'availability',
        body: { nickname: '백전1' },
      }),
    ).resolves.toEqual({ status: 'onboarding-response', httpStatus: 200, body })
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      new URL('https://dev-api.hashi.kr/api/v1/users/availability'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer fresh-apple-signup',
        }),
        credentials: 'omit',
        redirect: 'error',
        body: JSON.stringify({ nickname: '백전1' }),
      }),
    )
    expect(auth.writeRefresh).not.toHaveBeenCalled()
  })

  it.each([
    ['issuePhoneChallenge', 'challenges', { phone: '01012345678' }],
    [
      'confirmPhoneChallenge',
      'confirm',
      {
        phone: '01012345678',
        challengeId: '12345678-1234-1234-1234-123456789abc',
      },
    ],
  ] as const)(
    'uses the Apple onboarding bearer token for %s',
    async (operation, path, requestBody) => {
      const auth = setup(null)
      const body = { success: true }
      const fetch = vi.fn(async () => Response.json(body))
      vi.stubGlobal('fetch', fetch)
      auth.loginWithApple.mockResolvedValueOnce({
        registered: false,
        onboardingToken: 'fresh-apple-signup',
      })
      await auth.session.loginWithApple()

      await expect(
        auth.session.requestAppleOnboarding({ operation, body: requestBody }),
      ).resolves.toEqual({
        status: 'onboarding-response',
        httpStatus: 200,
        body,
      })
      expect(fetch).toHaveBeenCalledExactlyOnceWith(
        new URL(
          `https://dev-api.hashi.kr/api/v1/users/onboarding/phone/${path}`,
        ),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer fresh-apple-signup',
          }),
          credentials: 'omit',
          body: JSON.stringify(requestBody),
        }),
      )
      expect(auth.writeRefresh).not.toHaveBeenCalled()
    },
  )

  it('keeps signup completion app tokens native and returns only the WebView exchange proof', async () => {
    const auth = setup(null)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          {
            success: true,
            data: {
              userId: 41,
              tokens: {
                accessToken: 'app-access',
                refreshToken: 'app-refresh',
              },
            },
          },
          { status: 201 },
        ),
      ),
    )
    auth.loginWithApple.mockResolvedValueOnce({
      registered: false,
      onboardingToken: 'fresh-apple-signup',
    })
    await auth.session.loginWithApple()
    await expect(
      auth.session.requestAppleOnboarding({
        operation: 'complete',
        body: { nickname: 'HASHI' },
      }),
    ).resolves.toEqual({
      status: 'exchange',
      code: 'code',
      codeVerifier: 'verifier',
    })
    expect(auth.writeRefresh).toHaveBeenCalledExactlyOnceWith('app-refresh')
    expect(auth.issueCode).toHaveBeenCalledExactlyOnceWith(
      'app-access',
      'challenge',
    )
    await expect(auth.session.restoreAppleOnboarding()).resolves.toBeNull()
  })

  it('reports completed signup when issuing the first exchange code fails', async () => {
    const auth = setup(null)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          {
            success: true,
            data: {
              tokens: {
                accessToken: 'app-access',
                refreshToken: 'app-refresh',
              },
            },
          },
          { status: 201 },
        ),
      ),
    )
    auth.loginWithApple.mockResolvedValueOnce({
      registered: false,
      onboardingToken: 'signup-only',
    })
    auth.issueCode.mockRejectedValueOnce(
      new Error('temporary issue-code failure'),
    )
    await auth.session.loginWithApple()

    await expect(
      auth.session.requestAppleOnboarding({ operation: 'complete', body: {} }),
    ).resolves.toEqual({ status: 'apple-onboarding-completed' })
    await expect(auth.session.restore()).resolves.toMatchObject({
      status: 'exchange',
    })
    expect(auth.reissue).toHaveBeenCalledWith('app-refresh')
  })

  it('lets a second completion request restore the saved session after auto-recovery fails', async () => {
    const auth = setup(null)
    const signup = vi.fn<typeof fetch>(async () =>
      Response.json(
        {
          success: true,
          data: {
            tokens: {
              accessToken: 'signup-access',
              refreshToken: 'signup-refresh',
            },
          },
        },
        { status: 201 },
      ),
    )
    vi.stubGlobal('fetch', signup)
    auth.loginWithApple.mockResolvedValueOnce({
      registered: false,
      onboardingToken: 'signup-only',
    })
    auth.reissue.mockRejectedValueOnce(new Error('temporary restore failure'))
    const request = { operation: 'complete' as const, body: {} }
    await auth.session.loginWithApple()

    await expect(
      auth.session.requestAppleOnboarding(request),
    ).resolves.toMatchObject({
      status: 'exchange',
    })
    await expect(auth.session.restore()).rejects.toThrow(
      'temporary restore failure',
    )

    await expect(auth.session.requestAppleOnboarding(request)).resolves.toEqual(
      {
        status: 'apple-onboarding-completed',
      },
    )
    await expect(auth.session.restore()).resolves.toMatchObject({
      status: 'exchange',
    })
    expect(auth.reissue.mock.calls).toEqual([
      ['signup-refresh'],
      ['signup-refresh'],
    ])
    expect(signup).toHaveBeenCalledOnce()
    expect(String(signup.mock.lastCall?.[0])).toBe(
      'https://dev-api.hashi.kr/api/v1/users/onboarding',
    )
    expect(signup.mock.lastCall?.[1]?.method).toBe('POST')
  })

  it('runs a fresh nickname check without waiting for a stale read and cancels the old fetch', async () => {
    const auth = setup(null)
    const started = Promise.withResolvers<AbortSignal>()
    const oldResponse = Promise.withResolvers<Response>()
    const fetch = vi
      .fn()
      .mockImplementationOnce((_url: URL, options: RequestInit) => {
        started.resolve(options.signal!)
        return oldResponse.promise
      })
      .mockResolvedValueOnce(Response.json({ success: true }))
    vi.stubGlobal('fetch', fetch)
    auth.loginWithApple.mockResolvedValueOnce({
      registered: false,
      onboardingToken: 'signup-only',
    })
    await auth.session.loginWithApple()
    const controller = new AbortController()
    const old = auth.session.requestAppleOnboarding(
      { operation: 'availability', body: { nickname: 'old' } },
      controller.signal,
    )
    const fetchSignal = await started.promise
    await expect(
      auth.session.requestAppleOnboarding({
        operation: 'availability',
        body: { nickname: 'new' },
      }),
    ).resolves.toMatchObject({ status: 'onboarding-response' })
    controller.abort()
    expect(fetchSignal.aborted).toBe(true)
    oldResponse.resolve(new Response(null, { status: 401 }))
    await expect(old).resolves.toEqual({ status: 'signed-out' })
    await expect(auth.session.restoreAppleOnboarding()).resolves.toEqual({
      status: 'apple-onboarding',
      onboarding: { id: 1 },
    })
  })

  it.each([
    { name: 'missing role', data: {} },
    { name: 'unknown role', data: { role: 'UNKNOWN' } },
    { name: 'unexpected member role', data: { role: 'USER', subjectId: 41 } },
  ])(
    'keeps the onboarding token for retry when auth/me returns $name',
    async ({ data }) => {
      const auth = setup(null)
      auth.loginWithApple.mockResolvedValueOnce({
        registered: false,
        onboardingToken: 'signup-only',
      })
      await auth.session.loginWithApple()
      const fetch = vi
        .fn()
        .mockResolvedValueOnce(Response.json({ success: true, data }))
        .mockResolvedValueOnce(
          Response.json({ success: true, data: { role: 'ONBOARDING' } }),
        )
      vi.stubGlobal('fetch', fetch)
      const api = createAppAuthApi('https://dev-api.hashi.kr')
      auth.canRestoreOnboarding.mockImplementation(
        api.canRestoreAppleOnboarding,
      )

      await expect(auth.session.restoreAppleOnboarding()).rejects.toThrow(
        'Invalid Apple onboarding session response',
      )
      await expect(auth.session.restoreAppleOnboarding()).resolves.toEqual({
        status: 'apple-onboarding',
        onboarding: { id: 1 },
      })
      expect(auth.canRestoreOnboarding.mock.calls).toEqual([
        ['signup-only'],
        ['signup-only'],
      ])
    },
  )

  it('ignores the result of an onboarding restore that completes after logout starts', async () => {
    const auth = setup(null)
    auth.loginWithApple.mockResolvedValueOnce({
      registered: false,
      onboardingToken: 'signup-only',
    })
    await auth.session.loginWithApple()
    const validation = deferred<boolean>()
    auth.canRestoreOnboarding.mockReturnValueOnce(validation.promise)

    const restoring = auth.session.restoreAppleOnboarding()
    await vi.waitFor(() =>
      expect(auth.canRestoreOnboarding).toHaveBeenCalledOnce(),
    )
    const loggingOut = auth.session.logout()
    validation.resolve(true)

    await expect(restoring).resolves.toBeNull()
    await expect(loggingOut).resolves.toEqual({ status: 'signed-out' })
    await expect(auth.session.restoreAppleOnboarding()).resolves.toBeNull()
    expect(auth.canRestoreOnboarding).toHaveBeenCalledOnce()
  })

  it.each(['', ' \t', 'x'.repeat(4097)])(
    'rejects an invalid Apple authorization code before sending it',
    async (code) => {
      const fetch = vi.fn()
      vi.stubGlobal('fetch', fetch)
      const api = createAppAuthApi('https://dev-api.hashi.kr')

      await expect(api.loginWithApple(code)).rejects.toMatchObject({
        reason: 'invalid-code',
      })
      expect(fetch).not.toHaveBeenCalled()
    },
  )

  it.each([
    [400, 'COMMON-400', 'invalid-code'],
    [401, 'AUTH-013', 'apple-rejected'],
    [401, 'AUTH-001', 'app-session-rejected'],
    [404, 'COMMON-404', 'route-unavailable'],
    [429, 'AUTH-011', 'device-limit'],
    [502, 'AUTH-014', 'apple-server-error'],
    [503, 'AUTH-012', 'service-unavailable'],
    [503, 'AUTH-015', 'service-unavailable'],
  ])(
    'classifies Apple HTTP %i %s without replaying the code',
    async (status, code, reason) => {
      const fetch = vi.fn(async () =>
        Response.json(
          { success: false, code, message: 'private response', data: null },
          { status },
        ),
      )
      vi.stubGlobal('fetch', fetch)
      const api = createAppAuthApi('https://dev-api.hashi.kr')

      await expect(api.loginWithApple('one-time-code')).rejects.toMatchObject({
        reason,
      })
      expect(fetch).toHaveBeenCalledOnce()
    },
  )

  it('treats an Apple request timeout as a failed attempt and never replays the code', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn(
      (_url, { signal }: RequestInit) =>
        new Promise<Response>((_, reject) => {
          signal!.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    )
    vi.stubGlobal('fetch', fetch)
    const api = createAppAuthApi('https://dev-api.hashi.kr')

    const result = expect(
      api.loginWithApple('one-time-code'),
    ).rejects.toMatchObject({
      reason: 'timeout',
    })
    await vi.advanceTimersByTimeAsync(10_000)
    await result
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('reuses the saved app session when the WebView needs a new handoff', async () => {
    const { session, issueCode, login, reissue, read } = setup(null)
    issueCode
      .mockResolvedValueOnce('first-code')
      .mockResolvedValueOnce('new-code')

    await expect(session.login()).resolves.toMatchObject({ code: 'first-code' })
    await expect(session.login()).resolves.toMatchObject({ code: 'new-code' })

    expect(login).toHaveBeenCalledExactlyOnceWith('kakao-access')
    expect(reissue).toHaveBeenCalledExactlyOnceWith('login-refresh')
    expect(read()).toBe('refresh-new')
  })

  it('opens Kakao after confirming cleanup of the expired saved session', async () => {
    const { session, login, reissue, logout } = setup()
    reissue.mockRejectedValueOnce(new AppSessionExpired())

    await expect(session.login()).resolves.toMatchObject({ status: 'exchange' })

    expect(reissue).toHaveBeenCalledExactlyOnceWith('refresh-old')
    expect(logout).toHaveBeenCalledExactlyOnceWith('refresh-old')
    expect(login).toHaveBeenCalledOnce()
  })

  it('does not open Kakao when app session reissue temporarily fails', async () => {
    const { session, login, reissue, read } = setup()
    reissue.mockRejectedValueOnce(new Error('offline'))

    await expect(session.login()).rejects.toThrow('offline')
    expect(login).not.toHaveBeenCalled()
    expect(read()).toBe('refresh-old')
  })

  it.each([400, 403, 404])(
    'allows explicit Kakao login after the saved refresh is rejected with %i',
    async (status) => {
      const auth = setup()
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response(null, { status })),
      )
      const session = auth.restart(
        createAppAuthApi('https://api.example.com').reissue,
      )

      await expect(session.restore()).rejects.toThrow()
      expect(auth.read()).toBe('refresh-old')
      expect(auth.getKakaoAccessToken).not.toHaveBeenCalled()

      await expect(session.login()).resolves.toMatchObject({
        status: 'exchange',
      })
      expect(auth.logout).toHaveBeenCalledExactlyOnceWith('refresh-old')
      expect(auth.getKakaoAccessToken).toHaveBeenCalledOnce()
      expect(auth.read()).toBe('login-refresh')
    },
  )

  it.each([429, 503])(
    'preserves the saved session and does not open Kakao on reissue HTTP %i',
    async (status) => {
      const auth = setup()
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response(null, { status })),
      )
      const session = auth.restart(
        createAppAuthApi('https://api.example.com').reissue,
      )

      await expect(session.login()).rejects.toThrow()
      expect(auth.clearRefresh).not.toHaveBeenCalled()
      expect(auth.getKakaoAccessToken).not.toHaveBeenCalled()
      expect(auth.read()).toBe('refresh-old')
    },
  )

  it('tries Kakao once when a restored session cannot issue a WebView code', async () => {
    const auth = setup()
    auth.issueCode.mockRejectedValue(new AppSessionExpired())

    await expect(auth.session.login()).rejects.toBeInstanceOf(AppSessionExpired)
    expect(auth.getKakaoAccessToken).toHaveBeenCalledOnce()
    expect(auth.issueCode.mock.calls.map(([access]) => access)).toEqual([
      'app-access',
      'kakao-app-access',
    ])
    expect(auth.read()).toBe('login-refresh')
  })

  it('completes explicit login if only the restored session is rejected', async () => {
    const auth = setup()
    auth.issueCode.mockRejectedValueOnce(new AppSessionExpired())

    await expect(auth.session.login()).resolves.toMatchObject({
      status: 'exchange',
    })
    expect(auth.getKakaoAccessToken).toHaveBeenCalledOnce()
    expect(auth.read()).toBe('login-refresh')
  })

  it('keeps the rotated session on a transient WebView code failure', async () => {
    const auth = setup()
    auth.issueCode.mockRejectedValueOnce(new Error('offline'))

    await expect(auth.session.login()).rejects.toThrow('offline')
    expect(auth.getKakaoAccessToken).not.toHaveBeenCalled()
    expect(auth.clearRefresh).not.toHaveBeenCalled()
    expect(auth.read()).toBe('refresh-new')
  })

  it('keeps the rotated refresh when issuing the WebView code returns 401', async () => {
    const { session, issueCode, login, reissue, clearRefresh, read } = setup()
    issueCode.mockRejectedValueOnce(new AppSessionExpired())

    await expect(session.restore()).rejects.toBeInstanceOf(AppSessionExpired)
    expect(read()).toBe('refresh-new')
    expect(clearRefresh).not.toHaveBeenCalled()

    await expect(session.login()).resolves.toMatchObject({ status: 'exchange' })
    expect(reissue).toHaveBeenLastCalledWith('refresh-new')
    expect(login).not.toHaveBeenCalled()
  })

  it.each(['readLogoutIntent', 'readRefresh'] as const)(
    'requires confirmed previous cleanup when %s keeps failing',
    async (failingRead) => {
      const auth = setup()
      auth[failingRead].mockRejectedValue(new Error('storage read failed'))

      await expect(auth.session.restore()).rejects.toThrow(
        'storage read failed',
      )
      expect(auth.getKakaoAccessToken).not.toHaveBeenCalled()

      if (failingRead === 'readRefresh') {
        await expect(auth.session.login()).resolves.toEqual({
          status: 'logout-unconfirmed',
        })
        expect(auth.login).not.toHaveBeenCalled()
        expect(auth.read()).toBe('refresh-old')
        return
      }

      await expect(auth.session.login()).resolves.toMatchObject({
        status: 'exchange',
      })
      expect(auth.reissue).not.toHaveBeenCalled()
      expect(auth.login).toHaveBeenCalledExactlyOnceWith('kakao-access')
      expect(auth.read()).toBe('login-refresh')
      expect(auth.writeLogoutIntent).toHaveBeenLastCalledWith(false)
    },
  )

  it.each([' ', 'x'.repeat(4097)])(
    'never authenticates or confirms unlink from a malformed saved refresh',
    async (invalidRefresh) => {
      const { session, login, reissue, clearRefresh, read } =
        setup(invalidRefresh)

      await expect(session.restore()).resolves.toEqual({ status: 'signed-out' })
      expect(reissue).not.toHaveBeenCalled()
      expect(login).not.toHaveBeenCalled()
      expect(clearRefresh).toHaveBeenCalledOnce()
      expect(read()).toBeNull()
      await expect(session.login()).resolves.toMatchObject({
        status: 'logout-unconfirmed',
      })
    },
  )

  it('does not replace invalid cleanup evidence while deletion keeps failing', async () => {
    const { session, reissue, clearRefresh, writeLogoutIntent, read } =
      setup(' ')
    clearRefresh.mockRejectedValue(new Error('delete failed'))

    await expect(session.restore()).rejects.toThrow('delete failed')
    await expect(session.login()).resolves.toMatchObject({
      status: 'logout-unconfirmed',
    })

    expect(reissue).not.toHaveBeenCalled()
    expect(read()).toBe(' ')
    expect(writeLogoutIntent).toHaveBeenLastCalledWith(true)
  })

  it('revokes the refresh from an in-flight rotation without issuing a handoff', async () => {
    const { session, events, read, reissue, issueCode } = setup()
    const started = deferred<void>()
    const rotation = deferred<{ accessToken: string; refreshToken: string }>()
    reissue.mockImplementationOnce(() => {
      started.resolve()
      return rotation.promise
    })
    const restore = session.restore()
    await started.promise
    const logout = session.logout()
    rotation.resolve({ accessToken: 'app-access', refreshToken: 'refresh-new' })
    await expect(restore).resolves.toEqual({ status: 'signed-out' })
    await expect(logout).resolves.toEqual({ status: 'signed-out' })
    expect(events).toEqual(['clear', 'revoke:refresh-new'])
    expect(issueCode).not.toHaveBeenCalled()
    expect(read()).toBeNull()
    await expect(session.restore()).resolves.toEqual({ status: 'signed-out' })
  })

  it('shares a restore request and returns only the one-time handoff', async () => {
    const { session, reissue, read } = setup()
    const first = session.restore()
    expect(session.restore()).toBe(first)
    await expect(first).resolves.toEqual({
      status: 'exchange',
      code: 'code',
      codeVerifier: 'verifier',
    })
    expect(reissue).toHaveBeenCalledOnce()
    expect(read()).toBe('refresh-new')
  })

  it('does not restore after a failed server logout', async () => {
    const { session, logout, read } = setup()
    logout.mockRejectedValueOnce(new Error('offline'))
    await expect(session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(read()).toBeNull()
    await expect(session.restore()).resolves.toEqual({ status: 'signed-out' })
    await expect(session.logout()).resolves.toEqual({ status: 'signed-out' })
    expect(logout.mock.calls).toEqual([['refresh-old'], ['refresh-old']])
  })

  it('blocks cold restore after both token deletion and revocation fail', async () => {
    const { session, restart, clearRefresh, logout, reissue, read } = setup()
    clearRefresh.mockRejectedValueOnce(new Error('delete failed'))
    logout.mockRejectedValueOnce(new Error('offline'))

    await expect(session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(read()).toBe('refresh-old')
    await expect(restart().restore()).resolves.toEqual({ status: 'signed-out' })
    expect(reissue).not.toHaveBeenCalled()
  })

  it('keeps restore blocked until explicit relogin saves a fresh session', async () => {
    const {
      session,
      restart,
      clearRefresh,
      logout,
      reissue,
      login,
      getKakaoAccessToken,
      writeRefresh,
      writeLogoutIntent,
      read,
    } = setup()
    clearRefresh.mockRejectedValueOnce(new Error('delete failed'))
    logout.mockRejectedValueOnce(new Error('offline'))
    await session.logout()

    getKakaoAccessToken.mockResolvedValueOnce(null)
    await expect(restart().login()).resolves.toEqual({ status: 'cancelled' })
    expect(read()).toBeNull()
    await expect(restart().restore()).resolves.toEqual({ status: 'signed-out' })

    writeRefresh.mockRejectedValueOnce(new Error('save failed'))
    await expect(restart().login()).rejects.toThrow('save failed')
    expect(read()).toBeNull()
    await expect(restart().restore()).resolves.toEqual({ status: 'signed-out' })

    writeLogoutIntent.mockRejectedValueOnce(new Error('marker reset failed'))
    await expect(restart().login()).rejects.toThrow('marker reset failed')
    await expect(restart().restore()).resolves.toEqual({ status: 'signed-out' })
    expect(reissue).not.toHaveBeenCalled()

    await expect(restart().login()).resolves.toMatchObject({
      status: 'exchange',
    })
    expect(login).toHaveBeenLastCalledWith('kakao-access')
    expect(read()).toBe('login-refresh')
    await expect(restart().restore()).resolves.toMatchObject({
      status: 'exchange',
    })
    expect(reissue).toHaveBeenCalledExactlyOnceWith('login-refresh')
  })

  it('does not attempt reissue if reading the logout intent fails', async () => {
    const { session, readLogoutIntent, reissue } = setup()
    readLogoutIntent.mockRejectedValueOnce(new Error('marker read failed'))

    await expect(session.restore()).rejects.toThrow('marker read failed')
    expect(reissue).not.toHaveBeenCalled()
  })

  it('rejects logout when no durable safeguard succeeds and supports retry', async () => {
    const {
      session,
      restart,
      clearRefresh,
      logout,
      writeLogoutIntent,
      writePendingLogout,
      read,
    } = setup()
    writeLogoutIntent.mockRejectedValueOnce(new Error('marker write failed'))
    writePendingLogout.mockRejectedValueOnce(new Error('pending write failed'))
    logout.mockRejectedValueOnce(new Error('offline'))

    await expect(session.logout()).rejects.toThrow(
      'App logout could not be secured',
    )
    expect(read()).toBe('refresh-old')
    expect(clearRefresh).not.toHaveBeenCalled()
    await expect(session.restore()).resolves.toEqual({ status: 'signed-out' })

    await expect(session.logout()).resolves.toEqual({ status: 'signed-out' })
    expect(logout.mock.calls).toEqual([['refresh-old'], ['refresh-old']])
    await expect(restart().restore()).resolves.toEqual({ status: 'signed-out' })
  })

  it('revokes an in-flight backend login result without persisting it after logout', async () => {
    const { session, login, logout, issueCode, writeRefresh } = setup(null)
    const started = deferred<void>()
    const backend = deferred<Awaited<ReturnType<typeof login>>>()
    login.mockImplementationOnce(() => {
      started.resolve()
      return backend.promise
    })
    const first = session.login()
    await started.promise
    const completion = session.logout()
    backend.resolve({
      registered: true,
      tokens: { accessToken: 'late-access', refreshToken: 'late-refresh' },
    })

    await expect(first).resolves.toEqual({ status: 'signed-out' })
    await expect(completion).resolves.toEqual({ status: 'signed-out' })
    expect(logout).toHaveBeenCalledExactlyOnceWith('late-refresh')
    expect(writeRefresh).not.toHaveBeenCalled()
    expect(issueCode).not.toHaveBeenCalled()
  })

  it.each([
    { action: 'restore', initial: 'refresh-old', latest: 'refresh-new' },
    { action: 'login', initial: null, latest: 'login-refresh' },
  ] as const)(
    'revokes the latest $action token after a failed write',
    async ({ action, initial, latest }) => {
      const { session, logout, writeRefresh, read, issueCode } = setup(initial)
      writeRefresh.mockRejectedValueOnce(new Error('write failed'))

      await expect(session[action]()).rejects.toThrow('write failed')
      expect(read()).toBe(initial)
      expect(issueCode).not.toHaveBeenCalled()

      await expect(session.logout()).resolves.toEqual({ status: 'signed-out' })
      expect(logout).toHaveBeenCalledExactlyOnceWith(latest)
      expect(read()).toBeNull()
    },
  )

  it('preserves unreadable cleanup proof and retries after reads recover', async () => {
    const { session, readRefresh, logout, read } = setup()
    readRefresh.mockRejectedValueOnce(new Error('read failed'))

    await expect(session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(logout).not.toHaveBeenCalled()
    expect(read()).toBe('refresh-old')
    await expect(session.logout()).resolves.toEqual({
      status: 'signed-out',
    })
    expect(logout).toHaveBeenCalledExactlyOnceWith('refresh-old')
  })

  it('starts revocation without waiting for deletion and reports a delete failure', async () => {
    const { session, clearRefresh, logout, reissue, read } = setup()
    const revokeStarted = deferred<void>()
    const deletion = deferred<void>()
    clearRefresh.mockImplementationOnce(() => deletion.promise)
    logout.mockImplementationOnce(async () => revokeStarted.resolve())
    const completion = session.logout()

    await revokeStarted.promise
    expect(logout).toHaveBeenCalledExactlyOnceWith('refresh-old')
    deletion.reject(new Error('delete failed'))
    await expect(completion).resolves.toEqual({ status: 'logout-unconfirmed' })
    expect(read()).toBe('refresh-old')
    await expect(session.restore()).resolves.toEqual({ status: 'signed-out' })
    expect(reissue).not.toHaveBeenCalled()
  })

  it('keeps device logout unconfirmed when the server session is already expired', async () => {
    const { session, logout, read, pendingLogout } = setup()
    logout.mockRejectedValueOnce(new AppSessionExpired())

    await expect(session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(read()).toBeNull()
    expect(pendingLogout()).toEqual({ refreshToken: 'refresh-old' })
  })

  it('retries an unconfirmed logout after restart without restoring authentication', async () => {
    const auth = setup()
    auth.logout.mockRejectedValueOnce(new Error('offline'))
    await expect(auth.session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    const restarted = auth.restart()
    await expect(restarted.restore()).resolves.toEqual({ status: 'signed-out' })
    expect(auth.reissue).not.toHaveBeenCalled()
    await expect(restarted.logout()).resolves.toEqual({ status: 'signed-out' })
    expect(auth.logout.mock.calls).toEqual([['refresh-old'], ['refresh-old']])
    expect(auth.pendingLogout()).toBeNull()
  })

  it('preserves logout proof when a binding retry detects expiry', async () => {
    const auth = setup()
    auth.reissue.mockRejectedValueOnce(new AppSessionExpired())
    const bind = vi.fn()
    expect(await auth.session.withAccessToken(bind)).toBe(false)
    expect(bind).not.toHaveBeenCalled()
    expect(auth.read()).toBeNull()
    expect(auth.pendingLogout()).toEqual({ refreshToken: 'refresh-old' })
    auth.reissue.mockClear()
    const restarted = auth.restart()
    await expect(restarted.restore()).resolves.toEqual({ status: 'signed-out' })
    expect(auth.reissue).not.toHaveBeenCalled()
    await expect(restarted.logout()).resolves.toEqual({ status: 'signed-out' })
    expect(auth.logout).toHaveBeenCalledExactlyOnceWith('refresh-old')
  })

  it('preserves logout proof when automatic session restoration detects expiry', async () => {
    const auth = setup()
    auth.reissue.mockRejectedValueOnce(new AppSessionExpired())
    await expect(auth.session.restore()).resolves.toEqual({
      status: 'signed-out',
    })
    expect(auth.pendingLogout()).toEqual({ refreshToken: 'refresh-old' })
    auth.reissue.mockClear()
    await expect(auth.restart().restore()).resolves.toEqual({
      status: 'signed-out',
    })
    expect(auth.reissue).not.toHaveBeenCalled()
    await expect(auth.restart().logout()).resolves.toEqual({
      status: 'signed-out',
    })
    expect(auth.logout).toHaveBeenCalledExactlyOnceWith('refresh-old')
  })

  it('does not claim unlink confirmation when pending logout has no usable proof', async () => {
    const auth = setup(null)
    await auth.writePendingLogout({ refreshToken: null })
    await expect(auth.restart().logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(auth.logout).not.toHaveBeenCalled()
    expect(auth.pendingLogout()).toEqual({ refreshToken: null })
  })

  it('does not turn an actual logout HTTP 401 into successful device unlinking', async () => {
    const auth = setup()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 401 })),
    )
    auth.logout.mockImplementation((refresh) =>
      createAppAuthApi('https://api.example.test').logout(refresh),
    )
    await expect(auth.session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(auth.read()).toBeNull()
    expect(auth.pendingLogout()).toEqual({ refreshToken: 'refresh-old' })
  })

  it('keeps the original proof behind the restore block if pending storage fails', async () => {
    const auth = setup()
    auth.writePendingLogout.mockRejectedValueOnce(new Error('write failed'))
    auth.logout.mockRejectedValueOnce(new Error('offline'))
    await expect(auth.session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(auth.read()).toBe('refresh-old')
    const restarted = auth.restart()
    await expect(restarted.restore()).resolves.toEqual({ status: 'signed-out' })
    expect(auth.reissue).not.toHaveBeenCalled()
    await expect(restarted.logout()).resolves.toEqual({ status: 'signed-out' })
    expect(auth.logout.mock.calls).toEqual([['refresh-old'], ['refresh-old']])
  })

  it('does not confirm logout until its persistent pending marker is removed', async () => {
    const auth = setup()
    const write = auth.writePendingLogout.getMockImplementation()!
    auth.writePendingLogout.mockImplementation(async (pending) => {
      if (pending === null) throw new Error('delete failed')
      await write(pending)
    })
    await expect(auth.session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(auth.logout).toHaveBeenCalledExactlyOnceWith('refresh-old')
    expect(auth.pendingLogout()).toEqual({ refreshToken: 'refresh-old' })
  })

  it('preserves unknown pending evidence when cleanup metadata cannot be read', async () => {
    const auth = setup()
    auth.readPendingLogout.mockRejectedValueOnce(new Error('read failed'))
    await expect(auth.session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(auth.logout).not.toHaveBeenCalled()
    expect(auth.read()).toBe('refresh-old')
  })

  it('requires explicit fresh login to recover from a pending device logout', async () => {
    const auth = setup(null)
    await auth.writePendingLogout({ refreshToken: 'expired-refresh' })
    await expect(auth.session.restore()).resolves.toEqual({
      status: 'signed-out',
    })
    expect(auth.reissue).not.toHaveBeenCalled()
    await expect(auth.session.login()).resolves.toMatchObject({
      status: 'exchange',
    })
    expect(auth.getKakaoAccessToken).toHaveBeenCalledOnce()
    expect(auth.read()).toBe('login-refresh')
    expect(auth.pendingLogout()).toBeNull()
    expect(await auth.session.withAccessToken(async () => undefined)).toBe(true)
  })

  it('does not overwrite the only pending proof after a transient read failure', async () => {
    const auth = setup(null)
    await auth.writePendingLogout({ refreshToken: 'account-a-refresh' })
    auth.readPendingLogout.mockRejectedValueOnce(new Error('read failed'))
    await expect(auth.session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(auth.pendingLogout()).toEqual({ refreshToken: 'account-a-refresh' })
    expect(auth.logout).not.toHaveBeenCalled()
    await expect(auth.restart().logout()).resolves.toEqual({
      status: 'signed-out',
    })
    expect(auth.logout).toHaveBeenCalledExactlyOnceWith('account-a-refresh')
  })

  it('keeps the last durable proof if both persistence writes and server logout fail', async () => {
    const auth = setup()
    auth.writeLogoutIntent.mockRejectedValueOnce(new Error('write failed'))
    auth.writePendingLogout.mockRejectedValueOnce(new Error('write failed'))
    auth.logout.mockRejectedValueOnce(new Error('offline'))
    await expect(auth.session.logout()).rejects.toThrow(
      'App logout could not be secured',
    )
    expect(auth.read()).toBe('refresh-old')
    await expect(auth.restart().logout()).resolves.toEqual({
      status: 'signed-out',
    })
    expect(auth.logout.mock.calls).toEqual([['refresh-old'], ['refresh-old']])
  })

  it('does not issue another account session while the previous unlink remains unconfirmed', async () => {
    const auth = setup(null)
    await auth.writePendingLogout({ refreshToken: 'account-a-refresh' })
    auth.logout.mockRejectedValueOnce(new AppSessionExpired())
    await expect(auth.session.login()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(auth.getKakaoAccessToken).not.toHaveBeenCalled()
    expect(auth.read()).toBeNull()
    expect(auth.pendingLogout()).toEqual({ refreshToken: 'account-a-refresh' })
    await expect(auth.session.login()).resolves.toMatchObject({
      status: 'exchange',
    })
    expect(auth.logout.mock.calls).toEqual([
      ['account-a-refresh'],
      ['account-a-refresh'],
    ])
    expect(auth.read()).toBe('login-refresh')
    expect(auth.pendingLogout()).toBeNull()
  })

  it('does not replace account A proof if local cleanup fails before account B login', async () => {
    const auth = setup(null)
    await auth.writePendingLogout({ refreshToken: 'account-a-refresh' })
    const write = auth.writePendingLogout.getMockImplementation()!
    auth.writePendingLogout.mockImplementation(async (pending) => {
      if (pending === null) throw new Error('delete failed')
      await write(pending)
    })
    await expect(auth.session.login()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(auth.login).not.toHaveBeenCalled()
    expect(auth.read()).toBeNull()
    expect(auth.pendingLogout()).toEqual({ refreshToken: 'account-a-refresh' })
  })

  it('lets restore complete while the SDK is hung, times out, and retries', async () => {
    vi.useFakeTimers()
    const { session, getKakaoAccessToken, login, read } = setup(null)
    const started = deferred<void>()
    const oldAttempt = deferred<string>()
    getKakaoAccessToken.mockImplementationOnce(() => {
      started.resolve()
      return oldAttempt.promise
    })

    const first = session.login()
    const timeout = first.catch((error: unknown) => error)
    await started.promise
    await expect(session.restore()).resolves.toEqual({ status: 'signed-out' })
    await vi.advanceTimersByTimeAsync(120_000)
    expect(await timeout).toMatchObject({ message: 'Kakao login timed out' })

    await expect(session.login()).resolves.toMatchObject({ status: 'exchange' })
    oldAttempt.resolve('late-access')
    await vi.advanceTimersByTimeAsync(0)
    expect(login).toHaveBeenCalledExactlyOnceWith('kakao-access')
    expect(read()).toBe('login-refresh')
  })

  it('cancels an in-flight SDK login on logout without clearing a replacement attempt', async () => {
    const { session, getKakaoAccessToken, login, read } = setup(null)
    const started = deferred<void>()
    const oldAttempt = deferred<string>()
    const replacement = deferred<string>()
    getKakaoAccessToken
      .mockImplementationOnce(() => {
        started.resolve()
        return oldAttempt.promise
      })
      .mockReturnValueOnce(replacement.promise)

    const first = session.login()
    await started.promise
    const logout = session.logout()
    const second = session.login()
    expect(second).not.toBe(first)
    await expect(first).resolves.toEqual({ status: 'signed-out' })
    await expect(logout).resolves.toEqual({ status: 'signed-out' })

    oldAttempt.resolve('late-access')
    await oldAttempt.promise
    expect(session.login()).toBe(second)
    expect(login).not.toHaveBeenCalled()
    expect(read()).toBeNull()
    replacement.resolve('replacement-access')
    await expect(second).resolves.toMatchObject({ status: 'exchange' })
    expect(login).toHaveBeenCalledExactlyOnceWith('replacement-access')
  })
})

it('reuses a restored access token for consecutive and concurrent device actions', async () => {
  const auth = setup()
  await auth.session.restore()
  const action = vi.fn(async () => {})
  await Promise.all([
    auth.session.withAccessToken(action),
    auth.session.withAccessToken(action),
  ])
  expect(auth.reissue).toHaveBeenCalledTimes(1)
  expect(action.mock.calls).toEqual([['app-access'], ['app-access']])
})

it('refreshes an expired access token once for concurrent device actions', async () => {
  const auth = setup()
  const token = (exp: number) =>
    `header.${btoa(JSON.stringify({ exp }))}.signature`
  auth.reissue.mockResolvedValueOnce({
    accessToken: token(1),
    refreshToken: 'expired-refresh',
  })
  await auth.session.restore()
  const action = vi.fn(async () => {})
  await Promise.all([
    auth.session.withAccessToken(action),
    auth.session.withAccessToken(action),
  ])
  expect(auth.reissue).toHaveBeenCalledTimes(2)
  expect(auth.reissue).toHaveBeenLastCalledWith('expired-refresh')
})

it('refreshes once after access rejection and does not rotate again for network failure', async () => {
  const auth = setup()
  await auth.session.restore()
  const action = vi
    .fn<(access: string) => Promise<void>>()
    .mockRejectedValueOnce(
      new Error('registration failed', { cause: new AppSessionExpired() }),
    )
    .mockResolvedValueOnce(undefined)
  expect(await auth.session.withAccessToken(action)).toBe(true)
  expect(action).toHaveBeenCalledTimes(2)
  expect(auth.reissue).toHaveBeenCalledTimes(2)
  await expect(
    auth.session.withAccessToken(async () => {
      throw new Error('offline')
    }),
  ).rejects.toThrow('offline')
  await auth.session.withAccessToken(async () => {})
  expect(auth.reissue).toHaveBeenCalledTimes(2)
})

it('does not loop if a refreshed bearer is also rejected', async () => {
  const auth = setup()
  await auth.session.restore()
  const action = vi.fn(async () => {
    throw new AppSessionExpired()
  })
  await expect(auth.session.withAccessToken(action)).rejects.toBeInstanceOf(
    AppSessionExpired,
  )
  expect(action).toHaveBeenCalledTimes(2)
  expect(auth.reissue).toHaveBeenCalledTimes(2)
})

it('does not use cached access after logout while checking persisted state', async () => {
  const auth = setup()
  await auth.session.restore()
  const pendingRead = deferred<null>()
  auth.readPendingLogout.mockReturnValueOnce(pendingRead.promise)
  const action = vi.fn(async () => {})
  const registration = auth.session.withAccessToken(action)
  await vi.waitFor(() =>
    expect(auth.readPendingLogout).toHaveBeenCalledTimes(2),
  )
  const logout = auth.session.logout()
  pendingRead.resolve(null)
  expect(await registration).toBe(false)
  await logout
  expect(action).not.toHaveBeenCalled()
})

it('shares the device refresh with the first automatic WebView restore', async () => {
  const auth = setup()
  await auth.session.withAccessToken(async () => {})
  await expect(auth.session.restore()).resolves.toMatchObject({
    status: 'exchange',
  })
  expect(auth.reissue).toHaveBeenCalledTimes(1)
  expect(auth.issueCode).toHaveBeenCalledExactlyOnceWith(
    'app-access',
    'challenge',
  )
})

it('rotates again if the WebView rejects the device access token', async () => {
  const auth = setup()
  await auth.session.withAccessToken(async () => {})
  auth.issueCode.mockRejectedValueOnce(new AppSessionExpired())
  await expect(auth.session.restore()).resolves.toMatchObject({
    status: 'exchange',
  })
  expect(auth.reissue).toHaveBeenCalledTimes(2)
  expect(auth.issueCode).toHaveBeenCalledTimes(2)
})
