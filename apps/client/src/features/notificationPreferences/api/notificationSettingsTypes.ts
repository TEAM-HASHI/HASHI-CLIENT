import type { components } from '@/shared/api/generated/openapi'

export type NotificationSettingsTypes =
  components['schemas']['UpdateNotificationSettingsRequest']

export const parseNotificationSettings = (
  value: unknown,
): NotificationSettingsTypes => {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('pushEnabled' in value) ||
    typeof value.pushEnabled !== 'boolean' ||
    !('marketingConsent' in value) ||
    typeof value.marketingConsent !== 'boolean'
  ) {
    throw new Error('Invalid notification settings')
  }
  return {
    pushEnabled: value.pushEnabled,
    marketingConsent: value.marketingConsent,
  }
}
