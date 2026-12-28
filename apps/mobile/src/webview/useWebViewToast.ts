import { useState } from 'react'
import type { WebViewMessageEvent } from 'react-native-webview'
import {
  isToastMessage,
  type ToastMessage,
} from '@hashi/mobile-webview-protocol/toast'
import { getNavigationTarget } from './webviewNavigation'

export type ActiveToast = Extract<ToastMessage, { type: 'show' }>

export const readWebViewToast = (
  { url, data }: Pick<WebViewMessageEvent['nativeEvent'], 'url' | 'data'>,
  origin: string,
) => {
  if (getNavigationTarget(url, origin) !== 'internal') return
  try {
    const message: unknown = JSON.parse(data)
    if (isToastMessage(message)) return message
  } catch {
    return
  }
}

export const updateWebViewToast = (
  current: ActiveToast | null,
  message: ToastMessage,
) =>
  message.type === 'show'
    ? message
    : current?.id === message.id
      ? null
      : current

export const useWebViewToast = (webUrl: string | null) => {
  const [toast, setToast] = useState<ActiveToast | null>(null)
  const origin = webUrl ? new URL(webUrl).origin : ''
  const onMessage = ({ nativeEvent }: WebViewMessageEvent) => {
    const message = readWebViewToast(nativeEvent, origin)
    if (message) setToast((current) => updateWebViewToast(current, message))
  }
  return { toast, onMessage, reset: () => setToast(null) }
}
