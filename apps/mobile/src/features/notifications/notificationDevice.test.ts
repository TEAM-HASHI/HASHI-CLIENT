import { afterEach, expect, it, vi } from 'vitest'
import { createNotificationDevice } from './notificationDevice'

const id = '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'
afterEach(() => vi.useRealTimers())
const dependencies = () => ({
  platform: 'IOS' as const,
  configured: true,
  isRegistrationAllowed: vi.fn(async () => true),
  getId: vi.fn(async () => id),
  getPermission: vi.fn(async () => ({
    status: 'denied' as 'denied' | 'granted' | 'undetermined',
    canAskAgain: true,
  })),
  requestPermission: vi.fn<() => Promise<void>>(async () => undefined),
  getToken: vi.fn(async () => 'fcm-token'),
  openSettings: vi.fn(async () => undefined),
  register: vi.fn<
    (
      id: string,
      body: { platform: 'IOS' | 'ANDROID'; pushToken?: string },
      access?: string,
    ) => Promise<void>
  >(async () => undefined),
})

it('does not refresh a previous member connection while persistent logout is unconfirmed', async () => {
  const deps = dependencies()
  deps.isRegistrationAllowed.mockResolvedValue(false)
  const device = createNotificationDevice(deps)
  expect(await device.refresh()).toBeNull()
  expect(await device.requestPermission()).toBeNull()
  expect(deps.register).not.toHaveBeenCalled()
  expect(deps.requestPermission).not.toHaveBeenCalled()
  expect(deps.getToken).not.toHaveBeenCalled()
})

it('rechecks pending logout before sending a registration whose token lookup was delayed', async () => {
  const deps = dependencies()
  deps.getPermission.mockResolvedValue({
    status: 'granted',
    canAskAgain: false,
  })
  const token = Promise.withResolvers<string>()
  deps.getToken.mockReturnValueOnce(token.promise)
  const device = createNotificationDevice(deps)
  const refresh = device.refresh()
  await vi.waitFor(() => expect(deps.getToken).toHaveBeenCalledOnce())
  deps.isRegistrationAllowed.mockResolvedValue(false)
  token.resolve('old-member-token')
  expect(await refresh).toBeNull()
  expect(deps.register).not.toHaveBeenCalled()
})

it('registers the installation without prompting for permission or changing consent', async () => {
  const deps = dependencies()
  const device = createNotificationDevice(deps)
  expect(await device.refresh()).toMatchObject({
    installationId: id,
    permission: 'denied',
    registered: true,
    tokenAvailable: false,
  })
  expect(deps.requestPermission).not.toHaveBeenCalled()
  expect(deps.getToken).not.toHaveBeenCalled()
  expect(deps.register).toHaveBeenCalledExactlyOnceWith(
    id,
    { platform: 'IOS' },
    undefined,
  )
})

it('gets the actual granted permission and FCM token only after an explicit request', async () => {
  const deps = dependencies()
  deps.requestPermission.mockImplementation(async () => {
    deps.getPermission.mockResolvedValue({
      status: 'granted',
      canAskAgain: false,
    })
  })
  const device = createNotificationDevice(deps)
  expect(await device.requestPermission()).toMatchObject({
    permission: 'granted',
    tokenAvailable: true,
    canAskAgain: false,
  })
  expect(deps.requestPermission).toHaveBeenCalledOnce()
  expect(deps.register).toHaveBeenCalledWith(
    id,
    { platform: 'IOS', pushToken: 'fcm-token' },
    undefined,
  )
})

it('binds with a fresh login token but never reuses it for background refresh', async () => {
  const deps = dependencies()
  const device = createNotificationDevice(deps)
  await device.bind('member-token')
  await device.refresh()
  expect(deps.register.mock.calls.map((call) => call[2])).toEqual([
    'member-token',
    undefined,
  ])
})

it('drains in-flight registration and skips queued authenticated writes before logout', async () => {
  const deps = dependencies()
  const pending = Promise.withResolvers<void>()
  deps.register.mockReturnValueOnce(pending.promise)
  const device = createNotificationDevice(deps)
  const first = device.bind('old-member')
  await vi.waitFor(() => expect(deps.register).toHaveBeenCalledOnce())
  const late = device.bind('old-member')
  let drained = false
  const logout = device.prepareLogout().then(() => {
    drained = true
  })
  await Promise.resolve()
  expect(drained).toBe(false)
  pending.resolve()
  await Promise.all([first, late, logout])
  expect(deps.register).toHaveBeenCalledOnce()
  await device.refresh()
  expect(deps.register).toHaveBeenCalledOnce()
  device.finishLogout()
  await device.refresh()
  expect(deps.register.mock.calls.at(-1)?.[2]).toBeUndefined()
})

it('does not claim successful registration on failure and allows retry', async () => {
  const deps = dependencies()
  deps.register.mockRejectedValueOnce(new Error('offline'))
  const device = createNotificationDevice(deps)
  await expect(device.refresh()).rejects.toThrow('registration failed')
  expect(device.getSnapshot()?.registered).toBe(false)
  expect((await device.refresh())?.registered).toBe(true)
})

it('still registers without FCM when configuration is absent or token issuance fails', async () => {
  for (const configured of [false, true]) {
    const deps = dependencies()
    deps.configured = configured
    deps.getPermission.mockResolvedValue({
      status: 'granted',
      canAskAgain: false,
    })
    deps.getToken.mockRejectedValue(new Error('APNs unavailable'))
    expect(await createNotificationDevice(deps).refresh()).toMatchObject({
      configured,
      tokenAvailable: false,
      registered: true,
    })
    expect(deps.register).toHaveBeenCalledWith(
      id,
      { platform: 'IOS' },
      undefined,
    )
    if (!configured) expect(deps.getToken).not.toHaveBeenCalled()
  }
})

it('serializes token rotations so a late older request cannot overwrite the latest token', async () => {
  const deps = dependencies()
  deps.getPermission.mockResolvedValue({
    status: 'granted',
    canAskAgain: false,
  })
  deps.getToken.mockResolvedValueOnce('older').mockResolvedValueOnce('latest')
  const device = createNotificationDevice(deps)
  await Promise.all([device.refresh(), device.refresh()])
  expect(deps.register.mock.calls.map((call) => call[1].pushToken)).toEqual([
    'older',
    'latest',
  ])
})

it('does not hold logout behind an open OS permission dialog', async () => {
  const deps = dependencies()
  const permission = Promise.withResolvers<void>()
  deps.requestPermission.mockReturnValueOnce(permission.promise)
  const device = createNotificationDevice(deps)
  const request = device.requestPermission()
  await vi.waitFor(() => expect(deps.requestPermission).toHaveBeenCalledOnce())
  let ready = false
  const logout = device.prepareLogout().then(() => {
    ready = true
  })
  try {
    await vi.waitFor(() => expect(ready).toBe(true))
  } finally {
    permission.resolve()
  }
  await logout
  expect(await request).toBeNull()
  expect(deps.register).not.toHaveBeenCalled()
})

it('bounds a stalled token request and ignores its late token until the next refresh', async () => {
  vi.useFakeTimers()
  const deps = dependencies()
  deps.getPermission.mockResolvedValue({
    status: 'granted',
    canAskAgain: false,
  })
  const token = Promise.withResolvers<string>()
  deps.getToken.mockReturnValueOnce(token.promise)
  const device = createNotificationDevice(deps)
  const result = device.refresh()
  await vi.advanceTimersByTimeAsync(0)
  expect(deps.getToken).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(10_000)
  expect(await result).toMatchObject({
    tokenAvailable: false,
    registered: true,
  })
  token.resolve('late-token')
  await token.promise
  expect(deps.register).toHaveBeenCalledExactlyOnceWith(
    id,
    { platform: 'IOS' },
    undefined,
  )
})
