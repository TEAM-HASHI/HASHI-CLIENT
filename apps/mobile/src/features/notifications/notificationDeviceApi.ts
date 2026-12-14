import { AppSessionExpired } from '../auth/appAuthSession'
import { getHttpsUrl } from '../../shared/getHttpsUrl'
import { isInstallationId } from './installationId'

export type DevicePlatform = 'IOS' | 'ANDROID'
export type DeviceRegistration = {
  platform: DevicePlatform
  pushToken?: string
}
export type DeviceSettings = {
  pushEnabled: boolean
  marketingConsent: boolean
  marketingConsentChangedAt: string | null
}

export const createNotificationDeviceApi = (apiUrl: string | undefined) => {
  const base = getHttpsUrl(apiUrl)
  return {
    async register(
      id: string,
      body: DeviceRegistration,
      accessToken?: string,
    ): Promise<DeviceSettings> {
      if (!base || !isInstallationId(id))
        throw new Error('Invalid notification device configuration')
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 10_000)
      try {
        const response = await fetch(
          new URL('/api/v1/notification-devices/me', base),
          {
            method: 'PUT',
            credentials: 'omit',
            headers: {
              'Content-Type': 'application/json',
              'X-Installation-Id': id,
              ...(accessToken
                ? { Authorization: `Bearer ${accessToken}` }
                : {}),
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          },
        )
        if (response.status === 401 && accessToken)
          throw new AppSessionExpired()
        if (!response.ok) throw new Error('Notification device request failed')
        const result: unknown = await response.json()
        if (
          typeof result !== 'object' ||
          result === null ||
          !('success' in result) ||
          result.success !== true ||
          !('data' in result)
        )
          throw new Error('Invalid notification device response')
        const value = result.data
        if (
          typeof value !== 'object' ||
          value === null ||
          !('pushEnabled' in value) ||
          typeof value.pushEnabled !== 'boolean' ||
          !('marketingConsent' in value) ||
          typeof value.marketingConsent !== 'boolean'
        )
          throw new Error('Invalid notification device settings')
        const changedAt =
          'marketingConsentChangedAt' in value
            ? value.marketingConsentChangedAt
            : null
        if (changedAt !== null && typeof changedAt !== 'string')
          throw new Error('Invalid notification consent date')
        return {
          pushEnabled: value.pushEnabled,
          marketingConsent: value.marketingConsent,
          marketingConsentChangedAt: changedAt,
        }
      } finally {
        clearTimeout(timeout)
      }
    },
  }
}
