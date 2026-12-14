import {
  CryptoDigestAlgorithm,
  CryptoEncoding,
  digestStringAsync,
  getRandomBytesAsync,
} from 'expo-crypto'
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store'
import type { NotificationDeviceState } from '@hashi/mobile-webview-protocol/notifications'

import { createAppAuthApi } from './appAuthApi'
import { AppSessionExpired, createAppAuthSession } from './appAuthSession'
import {
  APP_LOGOUT_INTENT_KEY,
  APP_REFRESH_KEY,
  readPendingAppLogout,
  writePendingAppLogout,
} from './pendingAppLogout'
import {
  getInstallationId,
  nativeNotifications,
} from '../notifications/nativeNotifications'

const api = createAppAuthApi(process.env.EXPO_PUBLIC_API_URL)

const isKakaoCancellation = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  typeof error.code === 'string' &&
  /^(cancelled|canceled|access[ _-]?denied)$/i.test(error.code)

let initialized = false
let pendingDeviceBinding = false
let bindingAttempt = 0
let notificationAuthGeneration = 0
let deviceBindingRetry: Promise<void> | undefined
let notificationWrites = Promise.resolve()

const bindDevice = async (access: string, isCurrent: () => boolean) => {
  if (!isCurrent()) return null
  const attempt = ++bindingAttempt
  nativeNotifications.finishLogout()
  pendingDeviceBinding = true
  try {
    const state = await nativeNotifications.bind(access)
    if (isCurrent() && attempt === bindingAttempt) pendingDeviceBinding = false
    return state
  } catch (error) {
    if (error instanceof Error && error.cause instanceof AppSessionExpired)
      session.invalidateAccessToken(access)
    if (isCurrent() && attempt === bindingAttempt) pendingDeviceBinding = true
    throw error
  }
}

const session = createAppAuthSession({
  ...api,
  async onAuthenticated(access, isCurrent) {
    await bindDevice(access, isCurrent)
  },
  async logout(refresh) {
    await notificationWrites
    let id: string | undefined
    let lookupFailed = false
    try {
      id =
        (await readPendingAppLogout())?.installationId ??
        (await getInstallationId())
    } catch {
      lookupFailed = true
    }
    // Still revoke the app session if local device metadata cannot be read.
    await api.logout(refresh, id)
    if (lookupFailed)
      throw new Error('Notification device logout could not be confirmed')
  },
  readRefresh: () => getItemAsync(APP_REFRESH_KEY),
  writeRefresh: (token) => setItemAsync(APP_REFRESH_KEY, token),
  clearRefresh: () => deleteItemAsync(APP_REFRESH_KEY),
  readPendingLogout: readPendingAppLogout,
  async writePendingLogout(pending) {
    if (pending === null) return writePendingAppLogout(null)
    const installationId =
      (await readPendingAppLogout())?.installationId ??
      (await getInstallationId())
    await writePendingAppLogout({ ...pending, installationId })
  },
  async readLogoutIntent() {
    const intent = await getItemAsync(APP_LOGOUT_INTENT_KEY)
    return intent !== null && intent !== '0'
  },
  writeLogoutIntent: (pending) =>
    setItemAsync(APP_LOGOUT_INTENT_KEY, pending ? 'pending' : '0'),
  async getKakaoAccessToken(signal) {
    const nativeAppKey = process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY?.trim()
    if (!nativeAppKey) {
      throw new Error('Missing Kakao native app key')
    }
    if (!initialized) {
      const { initializeKakaoSDK } = await import('@react-native-kakao/core')
      if (signal.aborted) return null
      await initializeKakaoSDK(nativeAppKey)
      initialized = true
    }
    const kakao = await import('@react-native-kakao/user')
    if (signal.aborted) return null
    try {
      const login = await kakao.login()
      return login.accessToken
    } catch (error) {
      if (isKakaoCancellation(error)) return null
      throw error
    }
  },
  async createProof() {
    const bytes = await getRandomBytesAsync(32)
    const codeVerifier = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('')
    const digest = await digestStringAsync(
      CryptoDigestAlgorithm.SHA256,
      codeVerifier,
      { encoding: CryptoEncoding.BASE64 },
    )
    const codeChallenge = digest
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
    return { codeChallenge, codeVerifier }
  },
})

export const retryPendingDeviceBinding = () => {
  if (!pendingDeviceBinding) return Promise.resolve()
  const generation = notificationAuthGeneration
  const attempt = bindingAttempt
  deviceBindingRetry ??= session
    .withAccessToken(async (access) => {
      await bindDevice(access, () => generation === notificationAuthGeneration)
    })
    .then((authenticated) => {
      if (
        !authenticated &&
        generation === notificationAuthGeneration &&
        attempt === bindingAttempt
      )
        pendingDeviceBinding = false
    })
    .catch(() => undefined)
    .finally(() => {
      deviceBindingRetry = undefined
    })
  return deviceBindingRetry
}

export const refreshNotificationDevice = async () => {
  const generation = notificationAuthGeneration
  let registration: Promise<NotificationDeviceState | null> | undefined
  const authenticated = await session.withAccessToken(async (access) => {
    registration = bindDevice(
      access,
      () => generation === notificationAuthGeneration,
    )
    // Keep token lookup and device HTTP work outside the auth/handoff queue.
    void registration.catch(() => undefined)
  })
  if (generation !== notificationAuthGeneration) return null
  return authenticated ? (registration ?? null) : nativeNotifications.refresh()
}

export const requestNotificationPermission = () =>
  nativeNotifications.requestPermission(refreshNotificationDevice)

export const nativeAppAuth = {
  login: session.login,
  restore: session.restore,
  logout: () => {
    notificationAuthGeneration += 1
    bindingAttempt += 1
    pendingDeviceBinding = false
    notificationWrites = nativeNotifications.prepareLogout()
    return session.logout().then((result) => {
      if (result.status === 'signed-out') nativeNotifications.finishLogout()
      return result
    })
  },
}
