import { useRef } from 'react'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import {
  APPLE_LOGIN_ACTION,
  type AppAppleLoginFailure,
} from '@hashi/mobile-webview-protocol/auth'

import { AppAppleLoginError } from '../features/auth/appAuthApi'
import type { AppAuthResult } from '../features/auth/appAuthSession'
import {
  appleLoginAvailable,
  nativeAppAuth,
} from '../features/auth/nativeAppAuth'
import { getNavigationTarget } from './webviewNavigation'

const CHANNEL = 'hashi-app-auth-v1'

type AuthRequest = {
  id: string
  action: 'login' | 'restore' | 'logout' | typeof APPLE_LOGIN_ACTION
}
type AuthReply = AppAuthResult | AppAppleLoginFailure | { status: 'error' }

const parseRequest = (data: string): AuthRequest | undefined => {
  try {
    const value: unknown = JSON.parse(data)
    if (
      typeof value === 'object' &&
      value !== null &&
      'channel' in value &&
      value.channel === CHANNEL &&
      'id' in value &&
      typeof value.id === 'string' &&
      /^[a-f0-9-]{36}$/.test(value.id) &&
      'action' in value &&
      (value.action === 'login' ||
        value.action === APPLE_LOGIN_ACTION ||
        value.action === 'restore' ||
        value.action === 'logout')
    ) {
      return { id: value.id, action: value.action }
    }
  } catch {
    return undefined
  }
}

export const useAppAuthBridge = (webUrl: string | null) => {
  const ref = useRef<WebView>(null)
  const origin = webUrl ? new URL(webUrl).origin : ''

  const onMessage = (
    { nativeEvent }: WebViewMessageEvent,
    onLogout?: () => void,
  ) => {
    if (getNavigationTarget(nativeEvent.url, origin) !== 'internal') return
    const request = parseRequest(nativeEvent.data)
    const view = ref.current
    if (!request || !view) return
    if (request.action === 'logout') onLogout?.()

    const respond = (result: AuthReply) => {
      if (ref.current !== view) return
      const detail = JSON.stringify({ id: request.id, ...result })
      view.injectJavaScript(
        `if (window.top === window && location.origin === ${JSON.stringify(origin)}) { window.dispatchEvent(new CustomEvent(${JSON.stringify(CHANNEL)}, { detail: ${detail} })); } true;`,
      )
    }

    if (request.action === APPLE_LOGIN_ACTION && !appleLoginAvailable) {
      respond({ status: 'error' })
      return
    }
    const action =
      request.action === APPLE_LOGIN_ACTION
        ? nativeAppAuth.loginWithApple
        : nativeAppAuth[request.action]
    void action()
      .then(respond)
      .catch((error: unknown) => {
        if (
          request.action === APPLE_LOGIN_ACTION &&
          error instanceof AppAppleLoginError
        ) {
          respond({ status: 'apple-error', reason: error.reason })
        } else {
          respond({ status: 'error' })
        }
      })
  }

  return { ref, onMessage }
}
