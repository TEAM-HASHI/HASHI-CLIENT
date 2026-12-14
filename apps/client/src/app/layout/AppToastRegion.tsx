import {
  isValidElement,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { CheckIcon, CopyIcon, LinkIcon } from '@hashi/hds-icons'
import { ToastRegion, toastQueue } from '@hashi/hds-ui'
import {
  isToastMessage,
  TOAST_ARTWORK_USER_AGENT,
  TOAST_CHANNEL,
  TOAST_DARK_WARNING_USER_AGENT,
  TOAST_USER_AGENT,
  type ToastIcon,
  type ToastMessage,
} from '@hashi/mobile-webview-protocol/toast'
import { WarningToastBridgeIcon } from '@/shared/components/WarningToastBridgeIcon'
import { getNativeNavigation } from '@/shared/navigation/nativeNavigation'

const webPosition =
  'z-toast fixed inset-x-0 top-0 mx-auto w-full max-w-[var(--app-mobile-max-width,100%)] px-5 pt-[calc(32px+var(--safe-area-top,0px))]'

const WebToastRegion = ({ compact }: { compact: boolean }) => (
  <ToastRegion
    className={webPosition}
    style={
      compact
        ? { paddingTop: 'calc(20px + var(--safe-area-top, 0px))' }
        : undefined
    }
  />
)

const getToastIcon = (
  icon: ReactNode,
  capabilities: string[],
): ToastIcon | undefined => {
  if (!isValidElement<{ bridgeId?: unknown }>(icon)) return
  if (icon.type === LinkIcon) return 'link'
  if (icon.type === CheckIcon) return 'check'
  if (!capabilities.includes(TOAST_ARTWORK_USER_AGENT)) return
  if (icon.type === CopyIcon) return 'copy'
  if (icon.type === WarningToastBridgeIcon) {
    const { bridgeId } = icon.props
    if (bridgeId === 'map-toast-warning' || bridgeId === 'search-toast-warning')
      return bridgeId
    if (
      bridgeId === 'warning-triangle-dark' &&
      capabilities.includes(TOAST_DARK_WARNING_USER_AGENT)
    )
      return bridgeId
  }
}

const subscribe = (callback: () => void) => toastQueue.subscribe(callback)
const getToast = () => toastQueue.visibleToasts[0]
const getBridge = () =>
  navigator.userAgent.split(' ').includes(TOAST_USER_AGENT)
    ? getNativeNavigation()
    : undefined

const NativeToastRelay = ({
  bridge,
  compact,
}: {
  bridge: NonNullable<ReturnType<typeof getBridge>>
  compact: boolean
}) => {
  const toast = useSyncExternalStore(subscribe, getToast)
  const icon = getToastIcon(toast?.content.icon, navigator.userAgent.split(' '))
  const message =
    toast &&
    typeof toast.content.children === 'string' &&
    (!toast.content.icon || icon !== undefined)
      ? ({
          channel: TOAST_CHANNEL,
          type: 'show',
          id: toast.key,
          text: toast.content.children,
          icon,
        } satisfies ToastMessage)
      : undefined
  const payload = isToastMessage(message) ? JSON.stringify(message) : undefined

  useEffect(() => {
    if (!toast || payload === undefined) return
    const { key: id, timer, timeout } = toast
    bridge.postMessage(payload)
    if (timer && timeout != null) timer.reset(timeout)
    return () => {
      timer?.pause()
      bridge.postMessage(
        JSON.stringify({ channel: TOAST_CHANNEL, type: 'dismiss', id }),
      )
    }
  }, [bridge, payload, toast])

  return toast && payload === undefined ? (
    <WebToastRegion compact={compact} />
  ) : null
}

export const AppToastRegion = ({ compact = false }: { compact?: boolean }) => {
  const bridge = getBridge()
  return bridge ? (
    <NativeToastRelay bridge={bridge} compact={compact} />
  ) : (
    <WebToastRegion compact={compact} />
  )
}
