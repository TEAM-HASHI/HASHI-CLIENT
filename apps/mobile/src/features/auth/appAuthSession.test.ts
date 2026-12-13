import { afterEach, describe, expect, it, vi } from 'vitest'

import { createAppAuthApi } from './appAuthApi'
import {
  AppSessionExpired,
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
  onAuthenticated?: (access: string, isCurrent: () => boolean) => Promise<void>,
) => {
  let stored = initialRefresh
  let logoutPending = false
  const events: string[] = []
  const getKakaoAccessToken = vi.fn<() => Promise<string | null>>(
    async () => 'kakao-access',
  )
  const login = vi.fn(async () => ({
    registered: true as const,
    tokens: { accessToken: 'kakao-app-access', refreshToken: 'login-refresh' },
  }))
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
  const restart = (
    reissueSession: (refresh: string) => Promise<AppTokens> = reissue,
  ) =>
    createAppAuthSession({
      readRefresh,
      writeRefresh,
      clearRefresh,
      readLogoutIntent,
      writeLogoutIntent,
      getKakaoAccessToken,
      login,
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
    issueCode,
    login,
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

  it('opens Kakao again when the saved app session has expired', async () => {
    const { session, login, reissue, events } = setup()
    reissue.mockRejectedValueOnce(new AppSessionExpired())

    await expect(session.login()).resolves.toMatchObject({ status: 'exchange' })

    expect(reissue).toHaveBeenCalledExactlyOnceWith('refresh-old')
    expect(events).toEqual(['clear'])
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
      expect(auth.events).toEqual(['clear'])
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
    'requires a fresh Kakao login when %s keeps failing',
    async (failingRead) => {
      const auth = setup()
      auth[failingRead].mockRejectedValue(new Error('storage read failed'))

      await expect(auth.session.restore()).rejects.toThrow(
        'storage read failed',
      )
      expect(auth.getKakaoAccessToken).not.toHaveBeenCalled()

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
    'discards a saved refresh that fails the request validation',
    async (invalidRefresh) => {
      const { session, login, reissue, clearRefresh, read } =
        setup(invalidRefresh)

      await expect(session.restore()).resolves.toEqual({ status: 'signed-out' })
      expect(reissue).not.toHaveBeenCalled()
      expect(login).not.toHaveBeenCalled()
      expect(clearRefresh).toHaveBeenCalledOnce()
      expect(read()).toBeNull()
      await expect(session.login()).resolves.toMatchObject({
        status: 'exchange',
      })
    },
  )

  it('lets explicit login replace an invalid refresh if deletion fails', async () => {
    const { session, reissue, clearRefresh, writeLogoutIntent, read } =
      setup(' ')
    clearRefresh.mockRejectedValue(new Error('delete failed'))

    await expect(session.restore()).rejects.toThrow('delete failed')
    await expect(session.login()).resolves.toMatchObject({ status: 'exchange' })

    expect(reissue).not.toHaveBeenCalled()
    expect(read()).toBe('login-refresh')
    expect(writeLogoutIntent).toHaveBeenLastCalledWith(false)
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
    expect(read()).toBe('refresh-old')
    await expect(restart().restore()).resolves.toEqual({ status: 'signed-out' })

    writeRefresh.mockRejectedValueOnce(new Error('save failed'))
    await expect(restart().login()).rejects.toThrow('save failed')
    expect(read()).toBe('refresh-old')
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
    const { session, restart, clearRefresh, logout, writeLogoutIntent, read } =
      setup()
    writeLogoutIntent.mockRejectedValueOnce(new Error('marker write failed'))
    clearRefresh.mockRejectedValueOnce(new Error('delete failed'))
    logout.mockRejectedValueOnce(new Error('offline'))

    await expect(session.logout()).rejects.toThrow(
      'App logout could not be secured',
    )
    expect(read()).toBe('refresh-old')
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

  it('still clears storage after a read failure and reports unconfirmed logout', async () => {
    const { session, readRefresh, logout, read } = setup()
    readRefresh.mockRejectedValueOnce(new Error('read failed'))

    await expect(session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(logout).not.toHaveBeenCalled()
    expect(read()).toBeNull()
    await expect(session.logout()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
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

  it('confirms logout when local cleanup succeeds and the server session is already expired', async () => {
    const { session, logout, read } = setup()
    logout.mockRejectedValueOnce(new AppSessionExpired())

    await expect(session.logout()).resolves.toEqual({ status: 'signed-out' })
    expect(read()).toBeNull()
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
