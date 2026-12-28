import { request } from '@/shared/api/request'
import type { NotificationUnreadData } from '@/features/notification/types'

export const getNotificationUnread = async (
  signal?: AbortSignal,
): Promise<NotificationUnreadData> => {
  const data = await request<NotificationUnreadData>(
    '/api/v1/notifications/unread',
    signal ? { signal } : undefined,
  )
  if (!data || typeof data.hasUnread !== 'boolean')
    throw new Error('Invalid notification unread response')
  return data
}
