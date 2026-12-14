import { useRef, type RefObject } from 'react'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import {
  NOTIFICATION_CHANNEL,
  isNotificationRequest,
  type NotificationReply,
} from '@hashi/mobile-webview-protocol/notifications'
import { nativeNotifications } from '../features/notifications/nativeNotifications'
import {
  refreshNotificationDevice,
  requestNotificationPermission,
} from '../features/auth/nativeAppAuth'
import { NotificationRegistrationError } from '../features/notifications/notificationDevice'
import { getNavigationTarget } from './webviewNavigation'

export const useNotificationBridge = (
  webUrl: string | null,
  viewRef: RefObject<WebView | null>,
) => {
  const seen = useRef(new Map<string, number>())
  const origin = webUrl ? new URL(webUrl).origin : ''
  return ({ nativeEvent }: WebViewMessageEvent) => {
    if (getNavigationTarget(nativeEvent.url, origin) !== 'internal') return
    let value: unknown
    try {
      value = JSON.parse(nativeEvent.data)
    } catch {
      return
    }
    if (!isNotificationRequest(value)) return
    const view = viewRef.current
    if (!view) return
    const now = Date.now()
    for (const [id, expires] of seen.current)
      if (expires <= now) seen.current.delete(id)
    if (seen.current.has(value.id) || seen.current.size >= 100) return
    seen.current.set(value.id, value.expiresAt)
    const respond = (reply: NotificationReply) => {
      if (viewRef.current !== view || Date.now() > value.expiresAt) return
      view.injectJavaScript(
        `if(window.top===window&&location.origin===${JSON.stringify(origin)}){window.dispatchEvent(new CustomEvent(${JSON.stringify(NOTIFICATION_CHANNEL)},{detail:${JSON.stringify(reply)}}));}true;`,
      )
    }
    const run = async () => {
      if (value.action === 'open-settings')
        await nativeNotifications.openSettings()
      const state =
        value.action === 'request-permission'
          ? await requestNotificationPermission()
          : await refreshNotificationDevice()
      const identity = { id: value.id, documentId: value.documentId }
      respond(
        state
          ? { ...identity, status: 'success', state }
          : { ...identity, status: 'error' },
      )
    }
    void run().catch((error: unknown) => {
      const identity = { id: value.id, documentId: value.documentId }
      respond(
        error instanceof NotificationRegistrationError
          ? { ...identity, status: 'success', state: error.state }
          : { ...identity, status: 'error' },
      )
    })
  }
}
