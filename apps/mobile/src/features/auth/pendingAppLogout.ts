import * as SecureStore from 'expo-secure-store'
import { isInstallationId } from '../notifications/installationId'

export type PendingAppLogout = {
  refreshToken: string | null
  installationId?: string
}

const KEY = 'hashi.app.pending-logout.v1'
export const APP_REFRESH_KEY = 'hashi.app.refresh.v1'
export const APP_LOGOUT_INTENT_KEY = 'hashi.app.logout-intent.v1'
const options = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
}

export const readPendingAppLogout =
  async (): Promise<PendingAppLogout | null> => {
    const raw = await SecureStore.getItemAsync(KEY, options)
    if (raw === null) {
      const intent = await SecureStore.getItemAsync(APP_LOGOUT_INTENT_KEY)
      if (intent === null || intent === '0' || intent === 'confirmed')
        return null
      const refresh = await SecureStore.getItemAsync(APP_REFRESH_KEY)
      // Legacy logout left '1' after successful refresh deletion.
      // New incomplete operations use 'pending' and remain blocked without proof.
      if (intent === '1' && refresh === null) return null
      return {
        refreshToken:
          refresh?.trim() && refresh.length <= 4096 ? refresh : null,
      }
    }
    try {
      const value: unknown = JSON.parse(raw)
      if (
        typeof value === 'object' &&
        value !== null &&
        'installationId' in value &&
        isInstallationId(value.installationId)
      )
        return {
          refreshToken:
            'refreshToken' in value &&
            typeof value.refreshToken === 'string' &&
            value.refreshToken.trim() &&
            value.refreshToken.length <= 4096
              ? value.refreshToken
              : null,
          installationId: value.installationId,
        }
    } catch {
      // A damaged record is evidence of pending cleanup, never confirmation.
    }
    return { refreshToken: null }
  }

export const writePendingAppLogout = async (
  pending: PendingAppLogout | null,
) => {
  if (pending !== null) {
    await SecureStore.setItemAsync(KEY, JSON.stringify(pending), options)
    return
  }
  // Keep authentication restoration blocked while distinguishing confirmed cleanup.
  await SecureStore.setItemAsync(APP_LOGOUT_INTENT_KEY, 'confirmed')
  await SecureStore.deleteItemAsync(KEY, options)
}
