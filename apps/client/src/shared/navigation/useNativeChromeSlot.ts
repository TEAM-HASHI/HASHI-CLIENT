import { useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  ATOMIC_TABS_USER_AGENT,
  CHROME_CHANNEL,
  CHROME_USER_AGENT,
  isChromeCommand,
  type ChromeAction,
  type ChromeModel,
  type ChromeOffer,
} from '@hashi/mobile-webview-protocol/chrome'
import {
  getNativeNavigation,
  getNavigationDocumentId,
} from '@/shared/navigation/nativeNavigation'

let nextOfferId = 0
const hasModal = () => !!document.querySelector('[aria-modal="true"]')
let routeTabsOffer: ChromeOffer | undefined

export const getRouteTabsOffer = (documentId: string, key: string) =>
  routeTabsOffer?.documentId === documentId && routeTabsOffer.key === key
    ? routeTabsOffer
    : undefined

export const useNativeChromeSlot = <T extends HTMLElement>(
  model: ChromeModel | null,
  onAction?: (action: ChromeAction) => void,
) => {
  const { key } = useLocation()
  const ref = useRef<T>(null)
  const receiveAction = useRef(onAction)
  const [accepted, setAccepted] = useState<{
    key: string
    model: ChromeModel
  }>()

  useLayoutEffect(() => {
    receiveAction.current = onAction
  }, [onAction])

  useLayoutEffect(() => {
    const bridge = getNativeNavigation()
    if (!model || !bridge) return
    const capabilities = navigator.userAgent.split(' ')
    if (!capabilities.includes(CHROME_USER_AGENT)) return
    const documentId = getNavigationDocumentId()
    const atomicTabs =
      model.kind === 'tabs' && capabilities.includes(ATOMIC_TABS_USER_AGENT)
    const isObscured = () =>
      hasModal() ||
      (model.kind !== 'tabs' && !!document.querySelector('[data-hds-toast]'))
    let current: ChromeOffer | undefined
    let lastFrame = ''
    let animationFrame = 0
    let ready = false
    let observedElement: T | null = null

    const publish = (frame: ChromeOffer['frame']) => {
      ready = false
      current = {
        channel: CHROME_CHANNEL,
        type: 'offer',
        model,
        frame,
        key,
        documentId,
        id: ++nextOfferId,
      }
      if (atomicTabs) routeTabsOffer = current
      bridge.postMessage(JSON.stringify(current))
    }
    const update = (beforeRouteState = false) => {
      // A fixed-area portal can replace the DOM node without rerendering this hook.
      const element = ref.current?.isConnected ? ref.current : null
      if (element !== observedElement) {
        if (observedElement) resize?.unobserve(observedElement)
        if (element) resize?.observe(element)
        observedElement = element
      }
      const rect = element?.getBoundingClientRect()
      const frame =
        rect && rect.width > 0 && rect.height > 0 && !isObscured()
          ? {
              x: rect.left,
              y: rect.top,
              width: rect.width,
              height: rect.height,
            }
          : null
      const serialized = JSON.stringify(frame)
      if (lastFrame === serialized) return
      lastFrame = serialized
      if (!frame) setAccepted(undefined)
      else if (beforeRouteState) setAccepted({ key, model })
      publish(frame)
    }
    const handleCommand = (event: Event) => {
      const command: unknown = (event as CustomEvent<unknown>).detail
      if (
        !isChromeCommand(command) ||
        !current?.frame ||
        isObscured() ||
        command.documentId !== documentId ||
        command.key !== key ||
        command.id !== current.id
      )
        return
      if (command.type === 'accepted') {
        ready = true
        setAccepted({ key, model })
      } else if (ready) {
        receiveAction.current?.(command.action)
      }
    }
    const schedule = () => {
      cancelAnimationFrame(animationFrame)
      animationFrame = requestAnimationFrame(() => update())
    }
    window.addEventListener(CHROME_CHANNEL, handleCommand)
    window.addEventListener('resize', schedule)
    const resize =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(schedule)
    const overlays = new MutationObserver(schedule)
    overlays.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-modal'],
    })
    // The parent route effect includes these tabs in its navigation message.
    if (atomicTabs) update(true)
    else schedule()
    return () => {
      cancelAnimationFrame(animationFrame)
      window.removeEventListener(CHROME_CHANNEL, handleCommand)
      window.removeEventListener('resize', schedule)
      resize?.disconnect()
      overlays.disconnect()
      if (atomicTabs) {
        // Let a replacement route publish before withdrawing the old tabs.
        queueMicrotask(() => {
          if (routeTabsOffer !== current) return
          if (current?.frame) publish(null)
          routeTabsOffer = undefined
        })
      } else if (current?.frame) publish(null)
    }
  }, [key, model])

  return {
    ref,
    replaced: !!model && accepted?.key === key && accepted.model === model,
  }
}
