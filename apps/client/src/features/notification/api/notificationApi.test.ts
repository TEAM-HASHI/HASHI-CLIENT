import { beforeEach, describe, expect, it, vi } from 'vitest'
import { request } from '@/shared/api/request'
import { getNotifications } from '@/features/notification/api/getNotifications'
import { getNotificationUnread } from '@/features/notification/api/getNotificationUnread'
import { readNotification } from '@/features/notification/api/readNotification'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))
const requestMock = vi.mocked(request)
beforeEach(() => vi.resetAllMocks())

describe('notification endpoints', () => {
  it('requests ten items with numeric cursor and forwards cancellation', async () => {
    const page = { notifications: [], nextCursor: null, hasNext: false }
    requestMock.mockResolvedValue(page)
    const signal = new AbortController().signal
    await expect(getNotifications(42, signal)).resolves.toEqual(page)
    expect(requestMock).toHaveBeenCalledWith('/api/v1/notifications', {
      searchParams: { size: 10, cursor: 42 },
      signal,
    })
  })
  it('omits the first cursor and preserves a nullable target', async () => {
    const page = {
      notifications: [
        {
          notificationId: 9,
          type: 'POINT_REWARDED',
          title: '포인트',
          body: '지급',
          targetId: null,
          read: false,
          createdAt: '2026-12-13T12:00:00',
        },
      ],
      nextCursor: null,
      hasNext: false,
    }
    requestMock.mockResolvedValue(page)
    await expect(getNotifications(null)).resolves.toEqual(page)
    expect(requestMock).toHaveBeenCalledWith('/api/v1/notifications', {
      searchParams: { size: 10 },
    })
  })
  it.each([
    null,
    { notifications: [], hasNext: true, nextCursor: null },
    { notifications: [], hasNext: true, nextCursor: '42' },
  ])('rejects malformed pagination %j', async (data) => {
    requestMock.mockResolvedValue(data)
    await expect(getNotifications(null)).rejects.toThrow()
  })
  it('uses the dedicated unread response instead of deriving it from a page', async () => {
    requestMock.mockResolvedValue({ hasUnread: true })
    await expect(getNotificationUnread()).resolves.toEqual({ hasUnread: true })
  })
  it.each([null, {}, { hasUnread: 'false' }])(
    'rejects malformed unread response %j',
    async (data) => {
      requestMock.mockResolvedValue(data)
      await expect(getNotificationUnread()).rejects.toThrow()
    },
  )
  it('accepts a null success payload for the idempotent read POST', async () => {
    requestMock.mockResolvedValue(null)
    await expect(readNotification(7)).resolves.toBeUndefined()
    expect(requestMock).toHaveBeenCalledWith('/api/v1/notifications/7/read', {
      method: 'POST',
    })
  })
})
