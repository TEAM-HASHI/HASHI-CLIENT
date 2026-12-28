import { request } from '@/shared/api/request'
import type { NotificationListData } from '@/features/notification/types'

export const getNotifications = async (
  cursor: number | null,
  signal?: AbortSignal,
): Promise<NotificationListData> => {
  const data = await request<NotificationListData>('/api/v1/notifications', {
    searchParams: { size: 10, ...(cursor === null ? {} : { cursor }) },
    ...(signal ? { signal } : {}),
  })
  if (
    !data ||
    !Array.isArray(data.notifications) ||
    typeof data.hasNext !== 'boolean' ||
    (data.nextCursor !== null &&
      (!Number.isSafeInteger(data.nextCursor) || data.nextCursor <= 0)) ||
    (data.hasNext && data.nextCursor === null)
  )
    throw new Error('Invalid notification pagination response')
  return data
}
