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
  let pendingLogout: { refreshToken: string | null } | null = null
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
