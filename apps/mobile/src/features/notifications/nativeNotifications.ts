import { getInstallationTimeAsync } from 'expo-application'
import { randomUUID } from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import { Linking, Platform } from 'react-native'
import { readPendingAppLogout } from '../auth/pendingAppLogout'
import { createInstallationIdStore } from './installationId'
import { createNotificationDeviceApi } from './notificationDeviceApi'
import { createNotificationDevice } from './notificationDevice'
import { createNotificationConsentHistory } from './notificationConsentHistory'
import {
  getFcmToken,
  pushConfigured,
  readNotificationPermission,
  requestNotificationPermission,
} from './nativePushProvider'

const KEY = 'hashi.app.notification-installation.v1'
const options = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
}
const installation = createInstallationIdStore({
  read: () => SecureStore.getItemAsync(KEY, options),
  write: (value) => SecureStore.setItemAsync(KEY, value, options),
  randomUUID,
  installationTime: async () => (await getInstallationTimeAsync()).getTime(),
})
export const getInstallationId = installation.get
const CONSENT_KEY = 'hashi.app.notification-consent.v1'
export const notificationConsentHistory = createNotificationConsentHistory({
  read: () => SecureStore.getItemAsync(CONSENT_KEY, options),
  write: (value) => SecureStore.setItemAsync(CONSENT_KEY, value, options),
})

const api = createNotificationDeviceApi(process.env.EXPO_PUBLIC_API_URL)
export const nativeNotifications = createNotificationDevice({
  platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
  configured: pushConfigured,
  isRegistrationAllowed: async () => (await readPendingAppLogout()) === null,
  getId: getInstallationId,
  getPermission: readNotificationPermission,
  requestPermission: requestNotificationPermission,
  getToken: getFcmToken,
  openSettings: () => Linking.openSettings(),
  register: api.register,
})
