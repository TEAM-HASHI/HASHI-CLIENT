import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  storage: new Map<string, string>(),
  getPermission: vi.fn(),
  getToken: vi.fn(),
  fetch: vi.fn(),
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
vi.mock('expo-application', () => ({
  getInstallationTimeAsync: async () => new Date('2026-12-14T00:00:00Z'),
}))
vi.mock('expo-crypto', () => ({
  randomUUID: () => '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
}))
vi.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  Linking: { openSettings: vi.fn() },
}))
vi.mock('./nativePushProvider', () => ({
  pushConfigured: true,
  readNotificationPermission: mocks.getPermission,
  getFcmToken: mocks.getToken,
  requestNotificationPermission: vi.fn(),
}))
beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  mocks.storage.clear()
  vi.stubEnv('EXPO_PUBLIC_API_URL', 'https://api.example.test')
  vi.stubGlobal('fetch', mocks.fetch)
  mocks.getPermission.mockResolvedValue({
    status: 'granted',
    canAskAgain: false,
  })
  mocks.getToken.mockResolvedValue('fcm-token')
  mocks.fetch.mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          success: true,
          data: {
            pushEnabled: true,
            marketingConsent: false,
            marketingConsentChangedAt: null,
          },
        }),
      ),
  )
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it.each([
  '{"refreshToken":"expired-refresh"}',
  'corrupt',
  '{"refreshToken":42}',
])(
  'blocks cold-start lifecycle registration while logout evidence is %s',
  async (raw) => {
    mocks.storage.set('hashi.app.pending-logout.v1', raw)
    const { nativeNotifications } = await import('./nativeNotifications')
    expect(await nativeNotifications.refresh()).toBeNull()
    expect(mocks.getPermission).not.toHaveBeenCalled()
    expect(mocks.getToken).not.toHaveBeenCalled()
    expect(mocks.fetch).not.toHaveBeenCalled()
    mocks.storage.delete('hashi.app.pending-logout.v1')
    expect((await nativeNotifications.refresh())?.registered).toBe(true)
    expect(mocks.fetch).toHaveBeenCalledOnce()
  },
)

it('blocks cold-start registration when only the fallback logout intent survived', async () => {
  mocks.storage.set('hashi.app.logout-intent.v1', '1')
  mocks.storage.set('hashi.app.refresh.v1', 'account-a-refresh')
  const { nativeNotifications } = await import('./nativeNotifications')
  expect(await nativeNotifications.refresh()).toBeNull()
  expect(mocks.fetch).not.toHaveBeenCalled()
  mocks.storage.set('hashi.app.logout-intent.v1', 'confirmed')
  mocks.storage.delete('hashi.app.refresh.v1')
  expect((await nativeNotifications.refresh())?.registered).toBe(true)
})
