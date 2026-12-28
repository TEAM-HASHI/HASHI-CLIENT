import { afterEach, expect, it, vi } from 'vitest'
import { createNotificationDeviceApi } from './notificationDeviceApi'

const id = '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'
const fetchMock = vi.fn<typeof fetch>()
const data = {
  pushEnabled: true,
  marketingConsent: false,
  marketingConsentChangedAt: null,
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('registers without overwriting consent and associates the authenticated member', async () => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ success: true, data })),
  )
  expect(
    await createNotificationDeviceApi('https://api.example.test').register(
      id,
      { platform: 'IOS', pushToken: 'fcm' },
      'member',
    ),
  ).toEqual(data)
  expect(fetchMock).toHaveBeenCalledWith(
    new URL('https://api.example.test/api/v1/notification-devices/me'),
    expect.objectContaining({
      method: 'PUT',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        'X-Installation-Id': id,
        Authorization: 'Bearer member',
      },
      body: JSON.stringify({ platform: 'IOS', pushToken: 'fcm' }),
    }),
  )
})

it('registers a guest without a token or Authorization header', async () => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ success: true, data })),
  )
  await createNotificationDeviceApi('https://api.example.test').register(id, {
    platform: 'ANDROID',
  })
  const options = fetchMock.mock.calls[0][1]!
  expect(options.body).toBe('{"platform":"ANDROID"}')
  expect(options.headers).not.toHaveProperty('Authorization')
})

it.each([
  { success: false, data },
  { success: true, data: null },
  { success: true, data: { pushEnabled: true } },
])('rejects unsuccessful or malformed responses', async (body) => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body)))
  await expect(
    createNotificationDeviceApi('https://api.example.test').register(id, {
      platform: 'IOS',
    }),
  ).rejects.toThrow()
})

it('rejects HTTP failure and invalid identifiers without claiming success', async () => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockResolvedValue(new Response('{}', { status: 503 }))
  const api = createNotificationDeviceApi('https://api.example.test')
  await expect(api.register(id, { platform: 'IOS' })).rejects.toThrow()
  fetchMock.mockClear()
  await expect(api.register('nil', { platform: 'IOS' })).rejects.toThrow()
  expect(fetchMock).not.toHaveBeenCalled()
})
