import { beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  config: { notificationPushPlatforms: [] as string[] },
  permission: vi.fn(),
  request: vi.fn(),
  channel: vi.fn(),
}))
vi.mock('expo-constants', () => ({
  default: { expoConfig: { extra: mocks.config } },
}))
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }))
vi.mock('expo-notifications', () => ({
  getPermissionsAsync: mocks.permission,
  requestPermissionsAsync: mocks.request,
  setNotificationChannelAsync: mocks.channel,
  IosAuthorizationStatus: { PROVISIONAL: 3, EPHEMERAL: 4 },
}))
beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  mocks.config.notificationPushPlatforms = []
})

it.each([
  [{ granted: true, status: 'granted', canAskAgain: true }, 'granted'],
  [
    { granted: false, status: 'undetermined', canAskAgain: true },
    'undetermined',
  ],
  [{ granted: false, status: 'denied', canAskAgain: false }, 'denied'],
  [
    {
      granted: false,
      status: 'granted',
      canAskAgain: true,
      ios: { status: 3 },
    },
    'granted',
  ],
])(
  'uses actual OS permission without prompting',
  async (permission, expected) => {
    mocks.permission.mockResolvedValue(permission)
    const sdk = await import('./nativePushProvider')
    expect(await sdk.readNotificationPermission()).toEqual({
      status: expected,
      canAskAgain: permission.canAskAgain,
    })
    expect(mocks.request).not.toHaveBeenCalled()
  },
)

it('keeps an unconfigured Expo app usable without loading Firebase', async () => {
  const sdk = await import('./nativePushProvider')
  expect(sdk.pushConfigured).toBe(false)
  expect(() => sdk.registerBackgroundPush()).not.toThrow()
  await expect(sdk.getFcmToken()).rejects.toThrow('configuration unavailable')
})
