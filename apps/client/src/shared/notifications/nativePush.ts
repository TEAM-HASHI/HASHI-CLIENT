import {
  PUSH_CHANNEL,
  PUSH_USER_AGENT,
  isPushDeliveryId,
  parseNativePushEvent,
  type NativePushEvent,
  type WebPushMessage,
} from '@hashi/mobile-webview-protocol/push'
import { isHashiApp } from '@/shared/auth/appAuthChannel'
import { getNavigationDocumentId } from '@/shared/navigation/nativeNavigation'

let pendingDeliveryId: string | null = null

export const isCurrentNativePushDelivery = (deliveryId: string) =>
  pendingDeliveryId === deliveryId

const getBridge = () => {
  if (
    !isHashiApp() ||
    !navigator.userAgent.split(/\s+/).includes(PUSH_USER_AGENT)
  )
    return undefined
  const bridge = (
    window as Window & {
      ReactNativeWebView?: { postMessage: (value: string) => void }
    }
  ).ReactNativeWebView
  return typeof bridge?.postMessage === 'function' ? bridge : undefined
}
const send = (message: WebPushMessage) => {
  try {
    getBridge()?.postMessage(JSON.stringify(message))
  } catch {
    /* Pending native opens remain unacknowledged for the next ready event. */
  }
}
export const acknowledgeNativePush = (deliveryId: string) => {
  if (!isPushDeliveryId(deliveryId)) return
  if (pendingDeliveryId === deliveryId) pendingDeliveryId = null
  if (!getBridge()) return
  send({
    channel: PUSH_CHANNEL,
    documentId: getNavigationDocumentId(),
    action: 'ack',
    deliveryId,
  })
}
export const connectNativePush = (
  onEvent: (event: NativePushEvent) => void,
) => {
  if (!getBridge()) return () => undefined
  const documentId = getNavigationDocumentId()
  const receive = (event: Event) => {
    const message = parseNativePushEvent((event as CustomEvent<unknown>).detail)
    if (message?.documentId !== documentId) return
    if (message.kind === 'opened') pendingDeliveryId = message.deliveryId
    onEvent(message)
  }
  const ready = () =>
    send({ channel: PUSH_CHANNEL, documentId, action: 'ready' })
  window.addEventListener(PUSH_CHANNEL, receive)
  window.addEventListener('pageshow', ready)
  ready()
  return () => {
    window.removeEventListener(PUSH_CHANNEL, receive)
    window.removeEventListener('pageshow', ready)
  }
}
