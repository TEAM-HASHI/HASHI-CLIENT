import { useCallback, useState, type RefObject } from 'react'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import { isWebNavigationMessage } from '@hashi/mobile-webview-protocol'
import {
  CHROME_CHANNEL,
  isChromeOffer,
  type ChromeAction,
  type ChromeOffer,
  type ChromeSlot,
} from '@hashi/mobile-webview-protocol/chrome'
import { getNavigationTarget } from '../webview/webviewNavigation'
import type { BackLocation } from './deviceBack'

type Slots = Partial<Record<ChromeSlot, ChromeOffer>>

const matches = (offer: ChromeOffer, route: BackLocation) =>
  offer.documentId === route.documentId && offer.key === route.key

export const updateChromeSlots = (
  existing: Slots,
  location: BackLocation,
  message: unknown,
): Slots => {
  if (isChromeOffer(message)) {
    if (!matches(message, location)) return existing
    const slot = message.model.kind === 'tabs' ? 'tabs' : 'header'
    const previous = existing[slot]
    return previous && matches(previous, location) && previous.id >= message.id
      ? existing
      : { ...existing, [slot]: message }
  }

  if (!isWebNavigationMessage(message) || message.type !== 'navigation-state')
    return existing
  const { tabs, header } = existing
  const currentTabs = tabs && matches(tabs, location) ? tabs : undefined
  const offeredTabs = message.tabs
  const nextTabs =
    offeredTabs &&
    matches(offeredTabs, location) &&
    (!currentTabs || offeredTabs.id > currentTabs.id)
      ? offeredTabs
      : currentTabs
  const nextHeader = header && matches(header, location) ? header : undefined
  return tabs === nextTabs && header === nextHeader
    ? existing
    : { tabs: nextTabs, header: nextHeader }
}

export const useNativeChrome = (
  webUrl: string | null,
  view: RefObject<WebView | null>,
  getLocation: () => BackLocation | undefined,
) => {
  const [slots, setSlots] = useState<Slots>({})
  const origin = webUrl ? new URL(webUrl).origin : ''
  const reset = () => setSlots({})

  const onMessage = ({ nativeEvent }: WebViewMessageEvent) => {
    if (getNavigationTarget(nativeEvent.url, origin) !== 'internal') return
    let message: unknown
    try {
      message = JSON.parse(nativeEvent.data)
    } catch {
      return
    }
    const location = getLocation()
    if (!location) return
    setSlots((existing) => updateChromeSlots(existing, location, message))
  }

  const send = useCallback(
    (offer: ChromeOffer, action?: ChromeAction) => {
      const { documentId, key, id } = offer
      const detail = {
        documentId,
        key,
        id,
        ...(action ? { type: 'action', action } : { type: 'accepted' }),
      }
      view.current?.injectJavaScript(
        `if (window.top === window && location.origin === ${JSON.stringify(origin)}) { window.dispatchEvent(new CustomEvent(${JSON.stringify(CHROME_CHANNEL)}, { detail: ${JSON.stringify(detail)} })); } true;`,
      )
    },
    [origin, view],
  )

  return { slots, onMessage, send, reset }
}
