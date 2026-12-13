import { request } from '@/shared/api/request'
import {
  parseNotificationSettings,
  type NotificationSettingsTypes,
} from '@/features/notificationPreferences/api/notificationSettingsTypes'

export const updateNotificationSettings = async (
  installationId: string,
  body: NotificationSettingsTypes,
) =>
  parseNotificationSettings(
    await request<unknown>('api/v1/notification-devices/me/settings', {
      method: 'put',
      headers: { 'X-Installation-Id': installationId },
      json: body,
    }),
  )
