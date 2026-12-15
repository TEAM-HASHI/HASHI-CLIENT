import { request } from '@/shared/api/request'

export const readNotification = async (
  notificationId: number,
): Promise<void> => {
  await request<null>(`/api/v1/notifications/${notificationId}/read`, {
    method: 'POST',
  })
}
