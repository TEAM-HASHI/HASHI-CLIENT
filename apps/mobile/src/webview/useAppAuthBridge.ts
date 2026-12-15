import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import {
  APPLE_LOGIN_ACTION,
  APPLE_ONBOARDING_PATH,
  APPLE_ONBOARDING_REQUEST,
  APPLE_ONBOARDING_RESUMED_EVENT,
  CANCEL_APPLE_ONBOARDING_REQUEST,
  isAppleOnboardingRead,
  isAppleOnboardingRequest,
  type AppAppleLoginFailure,
  type AppleOnboardingRequest,
} from '@hashi/mobile-webview-protocol/auth'

import { AppAppleLoginError } from '../features/auth/appAuthApi'
import type { AppAuthResult } from '../features/auth/appAuthSession'
import {
  appleLoginAvailable,
  nativeAppAuth,
} from '../features/auth/nativeAppAuth'
import { getNavigationTarget } from './webviewNavigation'

const CHANNEL = 'hashi-app-auth-v1'

type SessionRequest = {
  id: string
  action: 'login' | 'restore' | 'logout' | typeof APPLE_LOGIN_ACTION
  resumeAppleOnboarding: boolean
}
type AuthRequest =
  | SessionRequest
  | { id: string; action: typeof CANCEL_APPLE_ONBOARDING_REQUEST }
  | {
      id: string
      action: typeof APPLE_ONBOARDING_REQUEST
      request: AppleOnboardingRequest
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
      'action' in value
    ) {
      if (value.action === CANCEL_APPLE_ONBOARDING_REQUEST) {
        return { id: value.id, action: value.action }
      }
      if (
        value.action === APPLE_ONBOARDING_REQUEST &&
        'request' in value &&
        isAppleOnboardingRequest(value.request)
      ) {
        return { id: value.id, action: value.action, request: value.request }
      }
      if (
        value.action !== 'login' &&
        value.action !== APPLE_LOGIN_ACTION &&
        value.action !== 'restore' &&
        value.action !== 'logout'
      )
        return
      return {
        id: value.id,
        action: value.action,
        resumeAppleOnboarding:
          'resumeAppleOnboarding' in value &&
          value.resumeAppleOnboarding === true,
      }
    }
  } catch {
    return undefined
  }
}

export const useAppAuthBridge = (webUrl: string | null) => {
  const ref = useRef<WebView>(null)
  const onboardingReads = useRef(new Map<string, AbortController>())
  const origin = webUrl ? new URL(webUrl).origin : ''

  useEffect(() => {
    if (!origin || !appleLoginAvailable) return
    let wasBackgrounded = false
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') wasBackgrounded = true
      if (state !== 'active' || !wasBackgrounded) return
      wasBackgrounded = false
      ref.current?.injectJavaScript(
        `if (window.top === window && location.origin === ${JSON.stringify(origin)} && location.pathname === ${JSON.stringify(APPLE_ONBOARDING_PATH)}) { window.dispatchEvent(new Event(${JSON.stringify(APPLE_ONBOARDING_RESUMED_EVENT)})); } true;`,
      )
    })
    return () => subscription.remove()
  }, [origin])

  const onMessage = (
    { nativeEvent }: WebViewMessageEvent,
    onLogout?: () => void,
  ) => {
    if (getNavigationTarget(nativeEvent.url, origin) !== 'internal') return
    const request = parseRequest(nativeEvent.data)
    const view = ref.current
    if (!request || !view) return
    const isOnboardingRequest = request.action === APPLE_ONBOARDING_REQUEST
    const isOnboardingPage =
      new URL(nativeEvent.url).pathname === APPLE_ONBOARDING_PATH
    const isCancelRequest = request.action === CANCEL_APPLE_ONBOARDING_REQUEST
    if (
      (isOnboardingRequest || isCancelRequest) &&
      (!appleLoginAvailable || !isOnboardingPage)
    )
      return
    if (request.action === CANCEL_APPLE_ONBOARDING_REQUEST) {
      onboardingReads.current.get(request.id)?.abort()
      return
    }
    const canResumeAppleOnboarding =
      request.action === 'restore' &&
      request.resumeAppleOnboarding &&
      appleLoginAvailable &&
      isOnboardingPage
    if (request.action === 'logout') {
      for (const controller of onboardingReads.current.values())
        controller.abort()
      onLogout?.()
    }

    const respond = (result: AuthReply) => {
      if (ref.current !== view) return
      const detail = JSON.stringify({ id: request.id, ...result })
      const routeGuard =
        isOnboardingRequest || canResumeAppleOnboarding
          ? ` && location.pathname === ${JSON.stringify(APPLE_ONBOARDING_PATH)}`
          : ''
      view.injectJavaScript(
        `if (window.top === window && location.origin === ${JSON.stringify(origin)}${routeGuard}) { window.dispatchEvent(new CustomEvent(${JSON.stringify(CHANNEL)}, { detail: ${detail} })); } true;`,
      )
    }

    if (request.action === APPLE_LOGIN_ACTION && !appleLoginAvailable) {
      respond({ status: 'error' })
      return
    }
    if (request.action === APPLE_ONBOARDING_REQUEST) {
      if (!isAppleOnboardingRead(request.request.operation)) {
        void nativeAppAuth
          .requestAppleOnboarding(request.request)
          .then(respond)
          .catch(() => respond({ status: 'error' }))
        return
      }
      if (onboardingReads.current.has(request.id)) return
      const controller = new AbortController()
      onboardingReads.current.set(request.id, controller)
      void nativeAppAuth
        .requestAppleOnboarding(request.request, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) respond(result)
        })
        .catch(() => {
          if (!controller.signal.aborted) respond({ status: 'error' })
        })
        .finally(() => onboardingReads.current.delete(request.id))
      return
    }
    const action =
      request.action === APPLE_LOGIN_ACTION
        ? nativeAppAuth.loginWithApple
        : nativeAppAuth[request.action]
    const result = canResumeAppleOnboarding
      ? nativeAppAuth
          .restoreAppleOnboarding()
          .then((onboarding) => onboarding ?? nativeAppAuth.restore())
      : action()
    void result.then(respond).catch((error: unknown) => {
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
