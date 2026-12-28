import { request } from '@/shared/api/request'
import { parseNotificationSettings } from '@/features/notificationPreferences/api/notificationSettingsTypes'

export const getNotificationSettings = async (
  installationId: string,
  signal?: AbortSignal,
) =>
  parseNotificationSettings(
    await request<unknown>('api/v1/notification-devices/me/settings', {
      headers: { 'X-Installation-Id': installationId },
      signal,
    }),
  )
