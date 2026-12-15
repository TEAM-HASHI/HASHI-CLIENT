import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { pushInbox } from './pushInbox'
import { subscribePushEvents } from './pushReception'

type MessagingSdk = typeof import('@react-native-firebase/messaging')

export const pushConfigured =
  Array.isArray(Constants.expoConfig?.extra?.notificationPushPlatforms) &&
  Constants.expoConfig.extra.notificationPushPlatforms.includes(Platform.OS)

const messaging = () => {
  if (!pushConfigured)
    throw new Error('Firebase push configuration unavailable')
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Native background handler must be installed synchronously; Expo Go must not load this module.
  const sdk: MessagingSdk = require('@react-native-firebase/messaging')
  return { sdk, instance: sdk.getMessaging() }
}

export const readNotificationPermission = async () => {
  const permission = await Notifications.getPermissionsAsync()
  const granted =
    permission.granted ||
    permission.ios?.status ===
      Notifications.IosAuthorizationStatus.PROVISIONAL ||
    permission.ios?.status === Notifications.IosAuthorizationStatus.EPHEMERAL
  return {
    status: granted
      ? ('granted' as const)
      : permission.status === 'undetermined'
        ? ('undetermined' as const)
        : ('denied' as const),
    canAskAgain: permission.canAskAgain,
  }
}

export const requestNotificationPermission = async () => {
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('hashi', {
      name: 'HASHI',
      importance: Notifications.AndroidImportance.HIGH,
    })
  await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  })
}

export const getFcmToken = async () => {
  if (Platform.OS === 'android')
    await Notifications.setNotificationChannelAsync('hashi', {
      name: 'HASHI',
      importance: Notifications.AndroidImportance.HIGH,
    })
  const { sdk, instance } = messaging()
  await sdk.setAutoInitEnabled(instance, true)
  if (
    Platform.OS === 'ios' &&
    !sdk.isDeviceRegisteredForRemoteMessages(instance)
  )
    await sdk.registerDeviceForRemoteMessages(instance)
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- HASHI server currently addresses FCM tokens; FID requires a separate backend migration.
  return sdk.getToken(instance)
}

export const subscribeFcmRefresh = async (onRefresh: () => void) => {
  if (!pushConfigured) return () => undefined
  const { sdk, instance } = messaging()
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- Keep the server's FCM token contract until FID messaging is adopted jointly.
  return sdk.onTokenRefresh(instance, onRefresh)
}

export const registerBackgroundPush = () => {
  if (!pushConfigured) return
  const { sdk, instance } = messaging()
  // Background notifications are displayed by the OS; keep only validated invalidation metadata in memory.
  sdk.setBackgroundMessageHandler(instance, async (message) => {
    pushInbox.receive(message)
  })
}

export const subscribePushReception = () => {
  if (!pushConfigured) return () => undefined
  const { sdk, instance } = messaging()
  return subscribePushEvents(
    {
      onMessage: (listener) => sdk.onMessage(instance, listener),
      onOpened: (listener) => sdk.onNotificationOpenedApp(instance, listener),
      getInitial: () => sdk.getInitialNotification(instance),
      readPermission: readNotificationPermission,
    },
    pushInbox,
  )
}
