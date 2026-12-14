import { beforeEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  storage: new Map<string, string>(),
  api: {
    login: vi.fn(),
    reissue: vi.fn(),
    logout: vi.fn(),
    issueCode: vi.fn(),
  },
  device: { bind: vi.fn(), prepareLogout: vi.fn(), finishLogout: vi.fn() },
  getId: vi.fn(),
}))
vi.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA256' },
  CryptoEncoding: { BASE64: 'BASE64' },
  getRandomBytesAsync: async () => new Uint8Array(32),
  digestStringAsync: async () => 'challenge',
}))
vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'device-only',
  getItemAsync: async (key: string) => mocks.storage.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    mocks.storage.set(key, value)
  },
  deleteItemAsync: async (key: string) => {
    mocks.storage.delete(key)
  },
}))
vi.mock('./appAuthApi', () => ({ createAppAuthApi: () => mocks.api }))
vi.mock('../notifications/nativeNotifications', () => ({
  nativeNotifications: mocks.device,
  getInstallationId: mocks.getId,
}))
beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  mocks.storage.clear()
  mocks.storage.set('hashi.app.refresh.v1', 'saved-refresh')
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

it('still revokes auth but reports an unconfirmed device logout if local metadata fails', async () => {
  mocks.getId.mockRejectedValue(new Error('locked storage'))
  const { nativeAppAuth } = await import('./nativeAppAuth')
  expect((await nativeAppAuth.logout()).status).toBe('logout-unconfirmed')
  expect(mocks.api.logout).toHaveBeenCalledExactlyOnceWith(
    'saved-refresh',
    undefined,
  )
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
