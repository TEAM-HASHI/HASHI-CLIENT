import { beforeEach, expect, it, vi } from 'vitest'
import { request } from '@/shared/api/request'
import { getNotificationSettings } from '@/features/notificationPreferences/api/getNotificationSettings'
import { updateNotificationSettings } from '@/features/notificationPreferences/api/updateNotificationSettings'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))
const id = '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'
beforeEach(() => vi.resetAllMocks())

it('설치 ID로 설정을 조회하고 서버의 두 값을 반환한다', async () => {
  vi.mocked(request).mockResolvedValue({
    pushEnabled: false,
    marketingConsent: true,
  })
  expect(await getNotificationSettings(id)).toEqual({
    pushEnabled: false,
    marketingConsent: true,
  })
  expect(request).toHaveBeenCalledWith(
    'api/v1/notification-devices/me/settings',
    expect.objectContaining({ headers: { 'X-Installation-Id': id } }),
  )
})

it.each([
  [true, true],
  [true, false],
  [false, true],
  [false, false],
])(
  '독립적인 전체/광고 값을 모두 저장한다 (%s, %s)',
  async (pushEnabled, marketingConsent) => {
    const body = { pushEnabled, marketingConsent }
    vi.mocked(request).mockResolvedValue(body)
    expect(await updateNotificationSettings(id, body)).toEqual(body)
    expect(request).toHaveBeenCalledWith(
      'api/v1/notification-devices/me/settings',
      expect.objectContaining({
        method: 'put',
        headers: { 'X-Installation-Id': id },
        json: body,
      }),
    )
  },
)

it.each([
  null,
  {},
  { pushEnabled: true },
  { pushEnabled: 'true', marketingConsent: false },
])('잘못된 성공 응답을 기본 설정으로 가장하지 않는다', async (value) => {
  vi.mocked(request).mockResolvedValue(value)
  await expect(getNotificationSettings(id)).rejects.toThrow(
    'Invalid notification settings',
  )
  await expect(
    updateNotificationSettings(id, {
      pushEnabled: true,
      marketingConsent: false,
    }),
  ).rejects.toThrow('Invalid notification settings')
})
