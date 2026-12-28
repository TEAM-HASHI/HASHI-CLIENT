import { useCallback, useEffect, useRef, type RefObject } from 'react'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import {
  PUSH_CHANNEL,
  parseWebPushMessage,
  type NativePushEvent,
} from '@hashi/mobile-webview-protocol/push'
import { pushInbox } from '../features/notifications/pushInbox'
import { getNavigationTarget } from './webviewNavigation'

interface PushDocument {
  view: WebView
  documentId: string
  receivedRevision: number
  receivedNoticeRevision: number
  deliveryId: string | null
}

export const usePushBridge = (
  webUrl: string | null,
  viewRef: RefObject<WebView | null>,
) => {
  const bound = useRef<PushDocument | null>(null)
  const origin = webUrl ? new URL(webUrl).origin : ''
  const reset = useCallback(() => {
    bound.current = null
  }, [])
  const flush = useCallback(() => {
    const document = bound.current
    if (!document || !origin || viewRef.current !== document.view) return
    const snapshot = pushInbox.getSnapshot()
    const send = (event: NativePushEvent) => {
      document.view.injectJavaScript(
        `if(window.top===window&&location.origin===${JSON.stringify(origin)}){window.dispatchEvent(new CustomEvent(${JSON.stringify(PUSH_CHANNEL)},{detail:${JSON.stringify(event)}}));}true;`,
      )
    }
    const identity = {
      channel: PUSH_CHANNEL,
      documentId: document.documentId,
    } as const
    const newsRevision =
      snapshot.receivedRevision - snapshot.receivedNoticeRevision
    if (newsRevision > document.receivedRevision) {
      document.receivedRevision = newsRevision
      send({ ...identity, kind: 'received' })
    }
    if (snapshot.receivedNoticeRevision > document.receivedNoticeRevision) {
      document.receivedNoticeRevision = snapshot.receivedNoticeRevision
      send({ ...identity, kind: 'received', scope: 'notice' })
    }
    if (
      snapshot.pending &&
      snapshot.pending.deliveryId !== document.deliveryId
    ) {
      document.deliveryId = snapshot.pending.deliveryId
      send({ ...identity, kind: 'opened', ...snapshot.pending })
    }
  }, [origin, viewRef])
  useEffect(() => {
    reset()
    const stop = pushInbox.subscribe(flush)
    return () => {
      stop()
      reset()
    }
  }, [flush, reset])

  return {
    reset,
    clearPending: () => {
      reset()
      pushInbox.clear()
    },
    onMessage: ({ nativeEvent }: WebViewMessageEvent) => {
      if (getNavigationTarget(nativeEvent.url, origin) !== 'internal') return
      let value: unknown
      try {
        value = JSON.parse(nativeEvent.data)
      } catch {
        return
      }
      const message = parseWebPushMessage(value)
      const view = viewRef.current
      if (!message || !view) return
      if (message.action === 'ready') {
        bound.current = {
          view,
          documentId: message.documentId,
          receivedRevision: 0,
          receivedNoticeRevision: 0,
          deliveryId: null,
        }
        flush()
      } else if (
        bound.current?.view === view &&
        bound.current.documentId === message.documentId &&
        bound.current.deliveryId === message.deliveryId
      ) {
        pushInbox.acknowledge(message.deliveryId)
      }
    },
  }
}
