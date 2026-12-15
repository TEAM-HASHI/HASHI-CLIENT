import { useEffect, useRef, type RefObject } from 'react'
import { AppState } from 'react-native'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import {
  NOTIFICATION_CHANNEL,
  NOTIFICATION_STATE_EVENT,
  isNotificationRequest,
  type NotificationReply,
} from '@hashi/mobile-webview-protocol/notifications'
import {
  nativeNotifications,
  notificationConsentHistory,
} from '../features/notifications/nativeNotifications'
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
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !origin) return
      viewRef.current?.injectJavaScript(
        `if(window.top===window&&location.origin===${JSON.stringify(origin)}){window.dispatchEvent(new Event(${JSON.stringify(NOTIFICATION_STATE_EVENT)}));}true;`,
      )
    })
    return () => subscription.remove()
  }, [origin, viewRef])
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
      const identity = { id: value.id, documentId: value.documentId }
      if (value.action === 'complete-consent') {
        const state =
          nativeNotifications.getSnapshot() ??
          (await refreshNotificationDevice())
        if (!state) throw new Error('Notification device unavailable')
        await notificationConsentHistory.complete(state.installationId)
        respond({
          ...identity,
          status: 'success',
          state: { ...state, consentCompleted: true },
        })
        return
      }
      if (value.action === 'open-settings')
        await nativeNotifications.openSettings()
      const state =
        value.action === 'request-permission'
          ? await requestNotificationPermission()
          : await refreshNotificationDevice()
      respond(
        state
          ? {
              ...identity,
              status: 'success',
              state: {
                ...state,
                consentCompleted: await notificationConsentHistory.isCompleted(
                  state.installationId,
                ),
              },
            }
          : { ...identity, status: 'error' },
      )
    }
    void run().catch(async (error: unknown) => {
      const identity = { id: value.id, documentId: value.documentId }
      if (error instanceof NotificationRegistrationError) {
        try {
          const consentCompleted = await notificationConsentHistory.isCompleted(
            error.state.installationId,
          )
          respond({
            ...identity,
            status: 'success',
            state: { ...error.state, consentCompleted },
          })
          return
        } catch {
          /* Storage failures must not look like completed consent. */
        }
      }
      respond({ ...identity, status: 'error' })
    })
  }
}
