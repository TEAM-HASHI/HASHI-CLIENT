import {
  NOTIFICATION_CHANNEL,
  NOTIFICATION_USER_AGENT,
  NOTIFICATION_CONSENT_USER_AGENT,
  isNotificationDeviceState,
  type NotificationAction,
  type NotificationDeviceState,
} from '@hashi/mobile-webview-protocol/notifications'
import { isHashiApp } from '@/shared/auth/appAuthChannel'

let documentId: string | undefined
const pending = new Map<NotificationAction, Promise<NotificationDeviceState>>()

export const hasNativeNotifications = () =>
  isHashiApp() &&
  window.navigator.userAgent.split(/\s+/).includes(NOTIFICATION_USER_AGENT)

export const hasNativeNotificationConsent = () =>
  hasNativeNotifications() &&
  window.navigator.userAgent
    .split(/\s+/)
    .includes(NOTIFICATION_CONSENT_USER_AGENT)

export const requestNotificationDevice = (
  action: NotificationAction = 'get-state',
) => {
  const existing = pending.get(action)
  if (existing) return existing
  const promise = new Promise<NotificationDeviceState>((resolve, reject) => {
    const bridge = (
      window as Window & {
        ReactNativeWebView?: { postMessage: (message: string) => void }
      }
    ).ReactNativeWebView
    if (
      !hasNativeNotifications() ||
      typeof bridge?.postMessage !== 'function'
    ) {
      reject(new Error('Native notification bridge unavailable'))
      return
    }
    const id = crypto.randomUUID()
    documentId ??= crypto.randomUUID()
    const currentDocument = documentId
    const timeoutMs = action === 'request-permission' ? 120_000 : 30_000
    const cleanup = () => {
      window.removeEventListener(NOTIFICATION_CHANNEL, receive)
      window.removeEventListener('pagehide', onPageHide)
      clearTimeout(timeout)
    }
    const onPageHide = () => {
      cleanup()
      reject(new Error('Notification document unloaded'))
    }
    const receive = (event: Event) => {
      const detail: unknown = (event as CustomEvent<unknown>).detail
      if (
        typeof detail !== 'object' ||
        detail === null ||
        !('id' in detail) ||
        detail.id !== id ||
        !('documentId' in detail) ||
        detail.documentId !== currentDocument
      )
        return
      cleanup()
      if (
        !('status' in detail) ||
        detail.status !== 'success' ||
        !('state' in detail) ||
        !isNotificationDeviceState(detail.state)
      ) {
        reject(new Error('Invalid native notification response'))
        return
      }
      const {
        installationId,
        platform,
        permission,
        canAskAgain,
        configured,
        tokenAvailable,
        registered,
        consentCompleted,
      } = detail.state
      resolve({
        installationId,
        platform,
        permission,
        canAskAgain,
        configured,
        tokenAvailable,
        registered,
        ...(consentCompleted === undefined ? {} : { consentCompleted }),
      })
    }
    const timeout = setTimeout(() => {
      cleanup()
      reject(new Error('Native notification request timed out'))
    }, timeoutMs)
    window.addEventListener(NOTIFICATION_CHANNEL, receive)
    window.addEventListener('pagehide', onPageHide)
    try {
      bridge.postMessage(
        JSON.stringify({
          channel: NOTIFICATION_CHANNEL,
          id,
          documentId: currentDocument,
          expiresAt: Date.now() + timeoutMs,
          action,
        }),
      )
    } catch (error) {
      cleanup()
      reject(error)
    }
  }).finally(() => pending.delete(action))
  pending.set(action, promise)
  return promise
}
