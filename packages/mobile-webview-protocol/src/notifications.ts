export const NOTIFICATION_CHANNEL = 'hashi:notifications:v1'
export const NOTIFICATION_USER_AGENT = 'HASHINotifications/1'
export const NOTIFICATION_CONSENT_USER_AGENT = 'HASHINotificationConsent/1'
export const NOTIFICATION_STATE_EVENT = 'hashi:notification-state-changed'
export type NotificationPermission = 'granted' | 'denied' | 'undetermined'
export type NotificationDeviceState = {
  installationId: string
  platform: 'IOS' | 'ANDROID'
  permission: NotificationPermission
  canAskAgain: boolean
  configured: boolean
  tokenAvailable: boolean
  registered: boolean
  consentCompleted?: boolean
}
export type NotificationAction =
  | 'get-state'
  | 'request-permission'
  | 'open-settings'
  | 'complete-consent'
export type NotificationRequest = {
  channel: typeof NOTIFICATION_CHANNEL
  id: string
  documentId: string
  expiresAt: number
  action: NotificationAction
}
export type NotificationReply = {
  id: string
  documentId: string
} & (
  | { status: 'success'; state: NotificationDeviceState }
  | { status: 'error' }
)

export const isNotificationId = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  )

export const isNotificationRequest = (
  value: unknown,
  now = Date.now(),
): value is NotificationRequest => {
  if (typeof value !== 'object' || value === null) return false
  const request = value as Partial<NotificationRequest>
  return (
    request.channel === NOTIFICATION_CHANNEL &&
    isNotificationId(request.id) &&
    isNotificationId(request.documentId) &&
    typeof request.expiresAt === 'number' &&
    Number.isFinite(request.expiresAt) &&
    request.expiresAt > now &&
    request.expiresAt <= now + 180_000 &&
    (request.action === 'get-state' ||
      request.action === 'request-permission' ||
      request.action === 'open-settings' ||
      request.action === 'complete-consent')
  )
}

export const isNotificationDeviceState = (
  value: unknown,
): value is NotificationDeviceState => {
  if (typeof value !== 'object' || value === null) return false
  const state = value as Partial<NotificationDeviceState>
  return (
    isNotificationId(state.installationId) &&
    (state.platform === 'IOS' || state.platform === 'ANDROID') &&
    (state.permission === 'granted' ||
      state.permission === 'denied' ||
      state.permission === 'undetermined') &&
    typeof state.canAskAgain === 'boolean' &&
    typeof state.configured === 'boolean' &&
    typeof state.tokenAvailable === 'boolean' &&
    typeof state.registered === 'boolean' &&
    (state.consentCompleted === undefined ||
      typeof state.consentCompleted === 'boolean')
  )
}
