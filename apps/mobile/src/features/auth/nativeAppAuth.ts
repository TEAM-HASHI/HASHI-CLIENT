import {
  CryptoDigestAlgorithm,
  CryptoEncoding,
  digestStringAsync,
  getRandomBytesAsync,
} from 'expo-crypto'
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store'
import { requireOptionalNativeModule } from 'expo'
import { Platform } from 'react-native'

import { isAppleLoginEnabled } from './appleLoginConfig'
import { AppAppleLoginError, createAppAuthApi } from './appAuthApi'
import { createAppAuthSession } from './appAuthSession'

const REFRESH_KEY = 'hashi.app.refresh.v1'
const LOGOUT_INTENT_KEY = 'hashi.app.logout-intent.v1'
const api = createAppAuthApi(process.env.EXPO_PUBLIC_API_URL)

export const appleLoginAvailable =
  isAppleLoginEnabled(
    Platform.OS,
    process.env.EXPO_PUBLIC_APPLE_LOGIN_ENABLED,
    process.env.EXPO_PUBLIC_API_URL,
  ) && requireOptionalNativeModule('ExpoAppleAuthentication') !== null

const getAppleAuthorizationCode = async (signal: AbortSignal) => {
  const apple = await import('expo-apple-authentication')
  if (signal.aborted) return null
  try {
    const { authorizationCode } = await apple.signInAsync()
    if (!authorizationCode) throw new AppAppleLoginError('invalid-code')
    return authorizationCode
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ERR_REQUEST_CANCELED'
    )
      return null
    throw error
  }
}

const isKakaoCancellation = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  typeof error.code === 'string' &&
  /^(cancelled|canceled|access[ _-]?denied)$/i.test(error.code)

let initialized = false

export const nativeAppAuth = createAppAuthSession({
  ...api,
  apple: appleLoginAvailable
    ? {
        getAuthorizationCode: getAppleAuthorizationCode,
        login: api.loginWithApple,
        canRestoreOnboarding: api.canRestoreAppleOnboarding,
        requestOnboarding: api.requestOnboarding,
      }
    : undefined,
  readRefresh: () => getItemAsync(REFRESH_KEY),
  writeRefresh: (token) => setItemAsync(REFRESH_KEY, token),
  clearRefresh: () => deleteItemAsync(REFRESH_KEY),
  async readLogoutIntent() {
    const intent = await getItemAsync(LOGOUT_INTENT_KEY)
    return intent !== null && intent !== '0'
  },
  writeLogoutIntent: (pending) =>
    setItemAsync(LOGOUT_INTENT_KEY, pending ? '1' : '0'),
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
