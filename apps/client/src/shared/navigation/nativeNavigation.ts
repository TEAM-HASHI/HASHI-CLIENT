import { useLayoutEffect, useRef } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import { getRouterHistoryIndex } from '@/shared/navigation/routerHistory'

export { NATIVE_NAVIGATION_CHANNEL } from '@hashi/mobile-webview-protocol'
export const NATIVE_BACK_EVENT = 'hashi:native-back'
export const NATIVE_BACK_OVERLAY_EVENT = 'hashi:native-back-overlay'
export const BACK_PREVIEW_POLICY_EVENT = 'hashi:back-preview-policy'
type BackDecision = { navigating?: boolean }
export type NativeBackHandler = () => void | 'navigating'
let documentId: string | undefined
let previewBlockers = 0

export const isBackPreviewBlocked = () => previewBlockers > 0

const updatePreviewBlockers = (change: number) => {
  previewBlockers += change
  queueMicrotask(() =>
    window.dispatchEvent(new Event(BACK_PREVIEW_POLICY_EVENT)),
  )
}

export const getNavigationDocumentId = () =>
  (documentId ??= globalThis.crypto?.randomUUID?.() ?? String(Math.random()))

export const hasInAppBackEntry = () => {
  const index = getRouterHistoryIndex()
  return index !== undefined && Number.isSafeInteger(index) && index > 0
}

export const goBackOr = (navigate: NavigateFunction, fallback: string) => {
  if (hasInAppBackEntry()) void navigate(-1)
  else void navigate(fallback, { replace: true })
  return 'navigating' as const
}

export const supportsBackState = () =>
  /\bHASHINavigation\/2\b/.test(window.navigator.userAgent)

export const supportsBackPreview = () =>
  /\bHASHIBackPreview\/[12]\b/.test(window.navigator.userAgent)

export const dispatchNativeBack = () => {
  const decision: BackDecision = {}
  const dispatch = (name: string) =>
    window.dispatchEvent(
      new CustomEvent(name, { cancelable: true, detail: decision }),
    )
  const intercepted =
    !dispatch(NATIVE_BACK_OVERLAY_EVENT) || !dispatch(NATIVE_BACK_EVENT)
  return { intercepted, navigating: decision.navigating === true }
}

export const getNativeNavigation = () => {
  if (
    typeof window === 'undefined' ||
    window.top !== window ||
    !/\bHASHINavigation\/1\b/.test(window.navigator.userAgent)
  )
    return undefined

  const bridge = (
    window as Window & {
      ReactNativeWebView?: { postMessage: (message: string) => void }
    }
  ).ReactNativeWebView
  return typeof bridge?.postMessage === 'function' ? bridge : undefined
}

export const useNativeBack = (
  onBack: NativeBackHandler,
  enabled = true,
  layer: 'page' | 'overlay' = 'page',
  blocksPreview = layer === 'overlay',
) => {
  const callback = useRef(onBack)
  useLayoutEffect(() => {
    callback.current = onBack
  }, [onBack])

  useLayoutEffect(() => {
    if (!enabled || !getNativeNavigation()) return
    const name =
      layer === 'overlay' ? NATIVE_BACK_OVERLAY_EVENT : NATIVE_BACK_EVENT
    const handleBack = (event: Event) => {
      if (event.defaultPrevented) return
      event.preventDefault()
      const result = callback.current()
      const decision = (event as CustomEvent<BackDecision | undefined>).detail
      if (decision && result === 'navigating') decision.navigating = true
    }
    window.addEventListener(name, handleBack)
    if (blocksPreview) updatePreviewBlockers(1)
    return () => {
      window.removeEventListener(name, handleBack)
      if (blocksPreview) updatePreviewBlockers(-1)
    }
  }, [blocksPreview, enabled, layer])
}
