import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  storage: new Map<string, string>(),
  api: {
    login: vi.fn(),
    loginWithApple: vi.fn(),
    loginForReview: vi.fn(),
    canRestoreAppleOnboarding: vi.fn(),
    requestOnboarding: vi.fn(),
    reissue: vi.fn(),
    logout: vi.fn(),
    issueCode: vi.fn(),
  },
  device: {
    bind: vi.fn(),
    prepareLogout: vi.fn(),
    finishLogout: vi.fn(),
    refresh: vi.fn(),
    requestPermission: vi.fn(),
  },
  kakaoLogin: vi.fn(),
  appleSignIn: vi.fn(),
  getId: vi.fn(),
  read: vi.fn<(key: string) => Promise<string | null>>(),
  write:
    vi.fn<(key: string, value: string, options?: unknown) => Promise<void>>(),
  remove: vi.fn<(key: string) => Promise<void>>(),
}))
vi.mock('expo', () => ({ requireOptionalNativeModule: () => ({}) }))
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
vi.mock('expo-apple-authentication', () => ({ signInAsync: mocks.appleSignIn }))
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA256' },
  CryptoEncoding: { BASE64: 'BASE64' },
  getRandomBytesAsync: async () => new Uint8Array(32),
  digestStringAsync: async () => 'challenge',
}))
vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 5,
  getItemAsync: mocks.read,
  setItemAsync: mocks.write,
  deleteItemAsync: mocks.remove,
}))
vi.mock('@react-native-kakao/core', () => ({ initializeKakaoSDK: vi.fn() }))
vi.mock('@react-native-kakao/user', () => ({ login: mocks.kakaoLogin }))
vi.mock('./appAuthApi', () => ({ createAppAuthApi: () => mocks.api }))
vi.mock('../notifications/nativeNotifications', () => ({
  nativeNotifications: mocks.device,
  getInstallationId: mocks.getId,
}))
beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.stubEnv('EXPO_PUBLIC_APPLE_LOGIN_ENABLED', '1')
  vi.stubEnv('EXPO_PUBLIC_API_URL', 'https://dev-api.hashi.kr')
  mocks.storage.clear()
  mocks.read.mockImplementation(async (key) => mocks.storage.get(key) ?? null)
  mocks.write.mockImplementation(async (key, value) => {
    mocks.storage.set(key, value)
  })
  mocks.remove.mockImplementation(async (key) => {
    mocks.storage.delete(key)
  })
  mocks.storage.set('hashi.app.refresh.v1', 'saved-refresh')
  mocks.api.login.mockResolvedValue({
    registered: true,
    tokens: { accessToken: 'new-member', refreshToken: 'new-refresh' },
  })
  mocks.appleSignIn.mockResolvedValue({ authorizationCode: 'apple-code' })
  mocks.api.loginWithApple.mockResolvedValue({
    registered: true,
    tokens: { accessToken: 'apple-member', refreshToken: 'apple-refresh' },
  })
  mocks.api.reissue.mockResolvedValue({
    accessToken: 'member',
    refreshToken: 'rotated',
  })
  mocks.api.issueCode.mockResolvedValue('code')
  mocks.device.bind.mockResolvedValue(undefined)
  mocks.device.prepareLogout.mockResolvedValue(undefined)
  mocks.api.logout.mockResolvedValue(undefined)
  mocks.getId.mockResolvedValue('0e2bea9b-9727-48b7-9a5e-acbd890d85e9')
})

afterEach(() => vi.unstubAllEnvs())

it('normalizes a legacy QA token and restores the ordinary notification flow', async () => {
  mocks.storage.set('hashi.app.refresh.v1', 'review:review-refresh')
  const {
    nativeAppAuth,
    refreshNotificationDevice,
    requestNotificationPermission,
  } = await import('./nativeAppAuth')
  await expect(nativeAppAuth.restore()).resolves.toMatchObject({
    status: 'exchange',
  })
  expect(mocks.api.reissue).toHaveBeenCalledExactlyOnceWith('review-refresh')
  expect(mocks.storage.get('hashi.app.refresh.v1')).toBe('rotated')
  await refreshNotificationDevice()
  await requestNotificationPermission()
  expect(mocks.device.bind.mock.calls.map(([access]) => access)).toEqual([
    'member',
    'member',
  ])
  expect(mocks.device.refresh).not.toHaveBeenCalled()
  expect(mocks.device.requestPermission).toHaveBeenCalledExactlyOnceWith(
    refreshNotificationDevice,
  )
})

it('waits for logout before review login and registers the device as a member', async () => {
  mocks.api.logout.mockRejectedValueOnce(new Error('offline'))
  mocks.api.loginForReview.mockResolvedValue({
    accessToken: 'review-access',
    refreshToken: 'review-refresh',
  })
  const { nativeAppAuth } = await import('./nativeAppAuth')

  expect((await nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  const revocation = Promise.withResolvers<void>()
  mocks.api.logout.mockReturnValueOnce(revocation.promise)
  const login = nativeAppAuth.loginForReview('tester', 'test-secret')
  await vi.waitFor(() => expect(mocks.api.logout).toHaveBeenCalledTimes(2))
  expect(mocks.api.loginForReview).not.toHaveBeenCalled()

  revocation.resolve()

  await expect(login).resolves.toBe(true)
  expect(mocks.api.loginForReview).toHaveBeenCalledExactlyOnceWith(
    'tester',
    'test-secret',
  )
  await expect(nativeAppAuth.restore()).resolves.toMatchObject({
    status: 'exchange',
  })
  expect(mocks.api.reissue).toHaveBeenCalledExactlyOnceWith('review-refresh')
  expect(mocks.device.bind).toHaveBeenCalledExactlyOnceWith('member')
})

it('preserves login on registration failure, then retries with the same valid access token', async () => {
  mocks.device.bind.mockRejectedValueOnce(new Error('offline'))
  const { nativeAppAuth, retryPendingDeviceBinding } =
    await import('./nativeAppAuth')
  expect((await nativeAppAuth.restore()).status).toBe('exchange')
  mocks.api.reissue.mockResolvedValueOnce({
    accessToken: 'fresh-member',
    refreshToken: 'fresh-refresh',
  })
  const retry = retryPendingDeviceBinding()
  expect(retryPendingDeviceBinding()).toBe(retry)
  await retry
  expect(mocks.device.bind.mock.calls.map((call) => call[0])).toEqual([
    'member',
    'member',
  ])
  expect(mocks.api.reissue).toHaveBeenCalledOnce()
  expect(mocks.api.issueCode).toHaveBeenCalledOnce()
})

it('waits for pending device writes before revoking the session with the same installation ID', async () => {
  const pending = Promise.withResolvers<void>()
  mocks.device.prepareLogout.mockReturnValueOnce(pending.promise)
  const { nativeAppAuth } = await import('./nativeAppAuth')
  const logout = nativeAppAuth.logout()
  await Promise.resolve()
  expect(mocks.api.logout).not.toHaveBeenCalled()
  pending.resolve()
  expect((await logout).status).toBe('signed-out')
  expect(mocks.api.logout).toHaveBeenCalledExactlyOnceWith(
    'saved-refresh',
    '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
  )
})

it('preserves the auth token and reports unconfirmed device cleanup when installation metadata is unavailable', async () => {
  mocks.getId.mockRejectedValue(new Error('locked storage'))
  const { nativeAppAuth } = await import('./nativeAppAuth')
  expect((await nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  expect(mocks.api.logout).toHaveBeenCalledExactlyOnceWith(
    'saved-refresh',
    undefined,
  )
  expect(mocks.storage.get('hashi.app.refresh.v1')).toBe('saved-refresh')
  expect(mocks.device.finishLogout).not.toHaveBeenCalled()
})

it('retries the saved unlink request with the same installation after a cold restart', async () => {
  mocks.api.logout.mockRejectedValueOnce(new Error('session rejected'))
  const first = await import('./nativeAppAuth')
  expect((await first.nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  expect(mocks.storage.has('hashi.app.refresh.v1')).toBe(false)
  mocks.getId.mockResolvedValue('5e17475b-884d-4c37-8c0b-26fc57e65d1e')
  vi.resetModules()
  const restarted = await import('./nativeAppAuth')
  expect((await restarted.nativeAppAuth.restore()).status).toBe('signed-out')
  expect(mocks.api.reissue).not.toHaveBeenCalled()
  expect((await restarted.nativeAppAuth.logout()).status).toBe('signed-out')
  expect(mocks.api.logout.mock.calls).toEqual([
    ['saved-refresh', '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'],
    ['saved-refresh', '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'],
  ])
})

it.each([
  'corrupt',
  '{"refreshToken":"old"}',
  '{"refreshToken":"old","installationId":"invalid"}',
])('keeps an incomplete pending logout record unconfirmed: %s', async (raw) => {
  mocks.storage.delete('hashi.app.refresh.v1')
  mocks.storage.set('hashi.app.pending-logout.v1', raw)
  const { nativeAppAuth } = await import('./nativeAppAuth')
  expect((await nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  expect(mocks.api.logout).not.toHaveBeenCalled()
  expect(mocks.device.finishLogout).not.toHaveBeenCalled()
})

it('does not bind an old login whose code arrives after logout', async () => {
  const pending = Promise.withResolvers<string>()
  mocks.api.issueCode.mockReturnValueOnce(pending.promise)
  const { nativeAppAuth } = await import('./nativeAppAuth')
  const restore = nativeAppAuth.restore()
  await vi.waitFor(() => expect(mocks.api.issueCode).toHaveBeenCalledOnce())
  const logout = nativeAppAuth.logout()
  pending.resolve('late-code')
  expect((await restore).status).toBe('signed-out')
  await logout
  expect(mocks.device.bind).not.toHaveBeenCalled()
})

it('retains retry after a newer binding fails behind an older successful binding', async () => {
  const first = Promise.withResolvers<void>()
  const second = Promise.withResolvers<void>()
  mocks.device.bind
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)
  const { nativeAppAuth, retryPendingDeviceBinding } =
    await import('./nativeAppAuth')
  await nativeAppAuth.restore()
  await nativeAppAuth.restore()
  await vi.waitFor(() => expect(mocks.device.bind).toHaveBeenCalledTimes(2))
  first.resolve()
  await Promise.resolve()
  second.reject(new Error('offline'))
  await new Promise((resolve) => setTimeout(resolve, 0))
  await retryPendingDeviceBinding()
  expect(mocks.device.bind).toHaveBeenCalledTimes(3)
})

it('replays the original logout after process restart without restoring the member', async () => {
  mocks.api.logout.mockRejectedValueOnce(new Error('offline'))
  const first = await import('./nativeAppAuth')
  expect((await first.nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  expect(mocks.storage.has('hashi.app.refresh.v1')).toBe(false)

  vi.resetModules()
  mocks.getId.mockResolvedValue('ec7b810d-e197-47ea-a12e-82979bdd3159')
  const restarted = await import('./nativeAppAuth')
  expect((await restarted.nativeAppAuth.restore()).status).toBe('signed-out')
  expect(mocks.api.logout.mock.calls).toEqual([
    ['saved-refresh', '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'],
    ['saved-refresh', '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'],
  ])
  expect(mocks.api.reissue).not.toHaveBeenCalled()
  expect(mocks.device.bind).not.toHaveBeenCalled()
})

it('keeps a failed logout pending across repeated restarts and blocks new login', async () => {
  mocks.api.logout.mockRejectedValue(new Error('offline'))
  const first = await import('./nativeAppAuth')
  expect((await first.nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  vi.resetModules()
  const restarted = await import('./nativeAppAuth')
  expect((await restarted.nativeAppAuth.restore()).status).toBe(
    'logout-unconfirmed',
  )
  await expect(restarted.nativeAppAuth.login()).rejects.toThrow(
    'App logout must be confirmed before login',
  )
  expect(mocks.api.login).not.toHaveBeenCalled()
  expect(mocks.api.reissue).not.toHaveBeenCalled()
  mocks.api.logout.mockResolvedValue(undefined)
  expect((await restarted.nativeAppAuth.logout()).status).toBe('signed-out')
  expect(mocks.api.logout).toHaveBeenLastCalledWith(
    'saved-refresh',
    '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
  )
})

it('preserves the only token when saving the durable request fails, then retries after restart', async () => {
  mocks.write
    .mockImplementationOnce(async (key, value) => {
      mocks.storage.set(key, value)
    })
    .mockRejectedValueOnce(new Error('secure write failed'))
  const { nativeAppAuth } = await import('./nativeAppAuth')
  expect((await nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  expect(mocks.api.logout).toHaveBeenCalledOnce()
  expect(mocks.storage.get('hashi.app.refresh.v1')).toBe('saved-refresh')
  vi.resetModules()
  const restarted = await import('./nativeAppAuth')
  expect((await restarted.nativeAppAuth.restore()).status).toBe('signed-out')
  expect(mocks.api.logout).toHaveBeenCalledTimes(2)
  expect(mocks.api.logout).toHaveBeenLastCalledWith(
    'saved-refresh',
    '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
  )
})

it('retains the exact request when removing it after a server success fails', async () => {
  mocks.remove.mockImplementation(async (key) => {
    if (key === 'hashi.app.pending-logout.v1')
      throw new Error('secure delete failed')
    mocks.storage.delete(key)
  })
  const { nativeAppAuth } = await import('./nativeAppAuth')
  expect((await nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  mocks.remove.mockImplementation(async (key) => {
    mocks.storage.delete(key)
  })
  vi.resetModules()
  const restarted = await import('./nativeAppAuth')
  expect((await restarted.nativeAppAuth.restore()).status).toBe('signed-out')
  expect(mocks.api.logout).toHaveBeenCalledTimes(2)
  expect(mocks.storage.has('hashi.app.pending-logout.v1')).toBe(false)
})

it('shares a pending logout retry between restore and foreground and never restores the old member', async () => {
  mocks.api.logout.mockRejectedValueOnce(new Error('offline'))
  await (await import('./nativeAppAuth')).nativeAppAuth.logout()
  vi.resetModules()
  const restarted = await import('./nativeAppAuth')
  const pending = Promise.withResolvers<void>()
  mocks.api.logout.mockReturnValueOnce(pending.promise)
  const retry = restarted.retryPendingLogout()
  expect(restarted.retryPendingLogout()).toBe(retry)
  const restoring = restarted.nativeAppAuth.restore()
  await vi.waitFor(() => expect(mocks.api.logout).toHaveBeenCalledTimes(2))
  pending.resolve()
  expect((await retry)?.status).toBe('signed-out')
  expect((await restoring).status).toBe('signed-out')
  expect(mocks.api.reissue).not.toHaveBeenCalled()
  expect(mocks.device.bind).not.toHaveBeenCalled()
})

it.each([
  'not-json',
  JSON.stringify({ refreshToken: 'saved-refresh', installationId: 'invalid' }),
])(
  'keeps a corrupt pending request without sending or restoring it: %s',
  async (saved) => {
    mocks.storage.set('hashi.app.pending-logout.v1', saved)
    const { nativeAppAuth } = await import('./nativeAppAuth')
    await expect(nativeAppAuth.restore()).resolves.toEqual({
      status: 'logout-unconfirmed',
    })
    expect(mocks.api.logout).not.toHaveBeenCalled()
    expect(mocks.api.reissue).not.toHaveBeenCalled()
    expect(mocks.storage.get('hashi.app.pending-logout.v1')).toBe(saved)
  },
)

it('keeps a 401 logout request for the next process instead of acknowledging it', async () => {
  const { AppSessionExpired } = await import('./appAuthSession')
  mocks.api.logout.mockRejectedValueOnce(new AppSessionExpired())
  const first = await import('./nativeAppAuth')
  expect((await first.nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  expect(mocks.device.finishLogout).not.toHaveBeenCalled()
  vi.resetModules()
  const restarted = await import('./nativeAppAuth')
  expect((await restarted.nativeAppAuth.restore()).status).toBe('signed-out')
  expect(mocks.api.logout.mock.calls).toEqual([
    ['saved-refresh', '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'],
    ['saved-refresh', '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'],
  ])
})

it.each(['foreground', 'second login'])(
  'does not cancel a fresh Kakao login after a completed logout on %s',
  async (trigger) => {
    vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', 'test-key')
    const app = await import('./nativeAppAuth')
    expect((await app.nativeAppAuth.logout()).status).toBe('signed-out')
    const sdk = Promise.withResolvers<{ accessToken: string }>()
    mocks.kakaoLogin.mockReturnValueOnce(sdk.promise)
    const login = app.nativeAppAuth.login()
    await vi.waitFor(() => expect(mocks.kakaoLogin).toHaveBeenCalledOnce())
    const other =
      trigger === 'foreground'
        ? app.retryPendingLogout()
        : app.nativeAppAuth.login()
    sdk.resolve({ accessToken: 'kakao-access' })
    const [result, otherResult] = await Promise.allSettled([login, other])
    expect(result).toMatchObject({
      status: 'fulfilled',
      value: { status: 'exchange' },
    })
    if (trigger === 'second login')
      expect(otherResult).toMatchObject({
        status: 'fulfilled',
        value: { status: 'exchange' },
      })
    expect(mocks.api.login).toHaveBeenCalledExactlyOnceWith('kakao-access')
    expect(mocks.api.logout).toHaveBeenCalledOnce()
    expect(mocks.storage.get('hashi.app.refresh.v1')).toBe('new-refresh')
  },
)

it('cancels a login whose durable-logout preflight finishes after explicit logout', async () => {
  vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', 'test-key')
  mocks.kakaoLogin.mockResolvedValue({ accessToken: 'kakao-access' })
  const reading = Promise.withResolvers<string | null>()
  mocks.read.mockImplementationOnce(() => reading.promise)
  const app = await import('./nativeAppAuth')
  const login = app.nativeAppAuth.login()
  expect((await app.nativeAppAuth.logout()).status).toBe('signed-out')
  reading.resolve(null)
  expect((await login).status).toBe('signed-out')
  expect(mocks.kakaoLogin).not.toHaveBeenCalled()
  expect(mocks.api.login).not.toHaveBeenCalled()
})

it.each(['installation lookup', 'request backup'])(
  'does not replace the old refresh when a delayed logout fails during %s',
  async (failure) => {
    vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', 'test-key')
    mocks.kakaoLogin.mockResolvedValue({ accessToken: 'kakao-access' })
    const marker = Promise.withResolvers<void>()
    const started = Promise.withResolvers<void>()
    mocks.write.mockImplementation(async (key, value) => {
      if (key === 'hashi.app.logout-intent.v1' && value === 'pending') {
        started.resolve()
        await marker.promise
      }
      if (key === 'hashi.app.pending-logout.v1' && failure === 'request backup')
        throw new Error('secure write failed')
      mocks.storage.set(key, value)
    })
    if (failure === 'installation lookup')
      mocks.getId.mockRejectedValueOnce(new Error('locked storage'))
    const { nativeAppAuth } = await import('./nativeAppAuth')
    const loggingOut = nativeAppAuth.logout()
    await started.promise
    const login = nativeAppAuth.login()
    // Let the old preflight observe the store before the marker write finishes.
    await new Promise((resolve) => setTimeout(resolve, 0))
    marker.resolve()
    const [logoutResult, loginResult] = await Promise.allSettled([
      loggingOut,
      login,
    ])
    expect(logoutResult).toMatchObject({
      status: 'fulfilled',
      value: { status: 'logout-unconfirmed' },
    })
    expect(loginResult.status).toBe('rejected')
    expect(mocks.kakaoLogin).not.toHaveBeenCalled()
    expect(mocks.api.login).not.toHaveBeenCalled()
    expect(mocks.api.logout).toHaveBeenCalledExactlyOnceWith(
      'saved-refresh',
      '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
    )
    expect(mocks.storage.get('hashi.app.refresh.v1')).toBe('saved-refresh')
    expect(mocks.storage.get('hashi.app.logout-intent.v1')).toBe('pending')
  },
)

it('shares a successful explicit logout with login, restore and foreground before starting Kakao', async () => {
  vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', 'test-key')
  mocks.kakaoLogin.mockResolvedValue({ accessToken: 'kakao-access' })
  const response = Promise.withResolvers<void>()
  mocks.api.logout.mockReturnValueOnce(response.promise)
  const app = await import('./nativeAppAuth')
  const loggingOut = app.nativeAppAuth.logout()
  expect(app.retryPendingLogout()).toBe(loggingOut)
  const login = app.nativeAppAuth.login()
  const restore = app.nativeAppAuth.restore()
  await vi.waitFor(() => expect(mocks.api.logout).toHaveBeenCalledOnce())
  expect(mocks.kakaoLogin).not.toHaveBeenCalled()
  response.resolve()
  expect((await loggingOut).status).toBe('signed-out')
  expect((await restore).status).toBe('signed-out')
  expect((await login).status).toBe('exchange')
  expect(mocks.api.logout).toHaveBeenCalledOnce()
  expect(mocks.api.login).toHaveBeenCalledExactlyOnceWith('kakao-access')
})

it('does not reuse a stale foreground preflight after explicit logout preparation fails', async () => {
  vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', 'test-key')
  mocks.kakaoLogin.mockResolvedValue({ accessToken: 'kakao-access' })
  const reading = Promise.withResolvers<string | null>()
  const started = Promise.withResolvers<void>()
  let delayed = false
  mocks.read.mockImplementation(async (key) => {
    if (key === 'hashi.app.logout-intent.v1' && !delayed) {
      delayed = true
      started.resolve()
      return reading.promise
    }
    return mocks.storage.get(key) ?? null
  })
  const app = await import('./nativeAppAuth')
  const foreground = app.retryPendingLogout()
  await started.promise
  mocks.getId.mockRejectedValue(new Error('locked storage'))
  expect((await app.nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  const login = app.nativeAppAuth.login()
  reading.resolve(null)
  const results = await Promise.allSettled([foreground, login])
  expect(results[1].status).toBe('rejected')
  expect(mocks.api.login).not.toHaveBeenCalled()
  expect(mocks.storage.get('hashi.app.refresh.v1')).toBe('saved-refresh')
})

it('does not retry confirmed cleanup and allows only explicit fresh login', async () => {
  mocks.storage.delete('hashi.app.refresh.v1')
  mocks.storage.set('hashi.app.logout-intent.v1', 'confirmed')
  vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', 'test-key')
  mocks.kakaoLogin.mockResolvedValue({ accessToken: 'kakao-access' })
  const app = await import('./nativeAppAuth')
  expect(await app.retryPendingLogout()).toBeNull()
  expect((await app.nativeAppAuth.restore()).status).toBe('signed-out')
  expect(mocks.api.logout).not.toHaveBeenCalled()
  expect(mocks.api.reissue).not.toHaveBeenCalled()
  expect(mocks.kakaoLogin).not.toHaveBeenCalled()
  expect((await app.nativeAppAuth.login()).status).toBe('exchange')
  expect(mocks.api.logout).not.toHaveBeenCalled()
  expect(mocks.api.login).toHaveBeenCalledExactlyOnceWith('kakao-access')
  expect(mocks.storage.get('hashi.app.logout-intent.v1')).toBe('0')
})

it('never confirms an unverified intent without proof or lets a new login replace it', async () => {
  mocks.storage.delete('hashi.app.refresh.v1')
  mocks.storage.set('hashi.app.logout-intent.v1', 'pending')
  const app = await import('./nativeAppAuth')
  expect((await app.retryPendingLogout())?.status).toBe('logout-unconfirmed')
  expect((await app.nativeAppAuth.restore()).status).toBe('logout-unconfirmed')
  await expect(app.nativeAppAuth.login()).rejects.toThrow(
    'App logout must be confirmed before login',
  )
  expect(mocks.api.logout).not.toHaveBeenCalled()
  expect(mocks.api.reissue).not.toHaveBeenCalled()
  expect(mocks.api.login).not.toHaveBeenCalled()
  expect(mocks.device.bind).not.toHaveBeenCalled()
  expect(mocks.storage.get('hashi.app.logout-intent.v1')).toBe('pending')
})

it('holds Apple authentication behind durable logout cleanup, then binds the new Apple member', async () => {
  const revocation = Promise.withResolvers<void>()
  mocks.storage.set(
    'hashi.app.pending-logout.v1',
    JSON.stringify({
      refreshToken: 'old-member',
      installationId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
    }),
  )
  mocks.api.logout.mockReturnValueOnce(revocation.promise)
  const { nativeAppAuth } = await import('./nativeAppAuth')
  const login = nativeAppAuth.loginWithApple()
  expect(nativeAppAuth.loginWithApple()).toBe(login)
  await vi.waitFor(() => expect(mocks.api.logout).toHaveBeenCalledOnce())
  expect(mocks.appleSignIn).not.toHaveBeenCalled()
  expect(await nativeAppAuth.login()).toEqual({ status: 'cancelled' })
  revocation.resolve()
  expect((await login).status).toBe('exchange')
  expect(mocks.api.loginWithApple).toHaveBeenCalledExactlyOnceWith('apple-code')
  await vi.waitFor(() =>
    expect(mocks.device.bind).toHaveBeenCalledWith('apple-member'),
  )
  expect(mocks.storage.get('hashi.app.refresh.v1')).toBe('apple-refresh')
})

it('blocks Apple authentication while logout remains unconfirmed', async () => {
  mocks.api.logout.mockRejectedValue(new Error('offline'))
  const { nativeAppAuth } = await import('./nativeAppAuth')
  expect((await nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  await expect(nativeAppAuth.loginWithApple()).rejects.toThrow(
    'App logout must be confirmed',
  )
  expect(mocks.appleSignIn).not.toHaveBeenCalled()
  expect(mocks.api.loginWithApple).not.toHaveBeenCalled()
  expect(mocks.device.bind).not.toHaveBeenCalled()
})

it('cancels a pending Apple credential on logout before it can register a device', async () => {
  mocks.storage.clear()
  const credential = Promise.withResolvers<{ authorizationCode: string }>()
  mocks.appleSignIn.mockReturnValueOnce(credential.promise)
  const { nativeAppAuth } = await import('./nativeAppAuth')
  const login = nativeAppAuth.loginWithApple()
  await vi.waitFor(() => expect(mocks.appleSignIn).toHaveBeenCalledOnce())
  const logout = nativeAppAuth.logout()
  credential.resolve({ authorizationCode: 'late-apple-code' })
  expect((await login).status).toBe('signed-out')
  expect((await logout).status).toBe('signed-out')
  expect(mocks.api.loginWithApple).not.toHaveBeenCalled()
  expect(mocks.device.bind).not.toHaveBeenCalled()
})

it('binds an Apple member only after onboarding completes and discards onboarding on logout', async () => {
  mocks.storage.clear()
  mocks.api.loginWithApple.mockResolvedValueOnce({
    registered: false,
    onboardingToken: 'apple-onboarding-token',
  })
  mocks.api.canRestoreAppleOnboarding.mockResolvedValue(true)
  mocks.api.requestOnboarding.mockResolvedValue({
    status: 'completed',
    tokens: {
      accessToken: 'apple-new-member',
      refreshToken: 'apple-new-refresh',
    },
  })
  const { nativeAppAuth } = await import('./nativeAppAuth')
  expect((await nativeAppAuth.loginWithApple()).status).toBe('unregistered')
  expect(mocks.device.bind).not.toHaveBeenCalled()
  expect(await nativeAppAuth.restoreAppleOnboarding()).toEqual({
    status: 'apple-onboarding',
    onboarding: { id: 1 },
  })
  const request = { operation: 'complete' as const, body: {} }
  expect((await nativeAppAuth.requestAppleOnboarding(request)).status).toBe(
    'exchange',
  )
  expect(mocks.api.requestOnboarding).toHaveBeenCalledExactlyOnceWith(
    request,
    'apple-onboarding-token',
    undefined,
  )
  await vi.waitFor(() =>
    expect(mocks.device.bind).toHaveBeenCalledWith('apple-new-member'),
  )
  expect(mocks.storage.get('hashi.app.refresh.v1')).toBe('apple-new-refresh')
  expect((await nativeAppAuth.logout()).status).toBe('signed-out')
  expect(await nativeAppAuth.restoreAppleOnboarding()).toBeNull()
  expect((await nativeAppAuth.requestAppleOnboarding(request)).status).toBe(
    'apple-onboarding-expired',
  )
  expect(mocks.api.requestOnboarding).toHaveBeenCalledOnce()
})
