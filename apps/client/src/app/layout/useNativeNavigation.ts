import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import {
  encodeWebNavigationMessage,
  isNativeBackCommand,
} from '@hashi/mobile-webview-protocol'

import { ROUTES } from '@/app/router/path'
import {
  getBackPreviewId,
  subscribeBackPreviewSession,
} from '@/app/router/installBackPreview'
import {
  canPreviewBackRoute,
  isProtectedBackRoute,
} from '@/app/router/protectedBackRoutes'
import {
  getNativeNavigation,
  getNavigationDocumentId,
  BACK_PREVIEW_POLICY_EVENT,
  dispatchNativeBack,
  hasInAppBackEntry,
  isBackPreviewBlocked,
  NATIVE_NAVIGATION_CHANNEL,
  observeModalChanges,
  supportsBackState,
  supportsBackPreview,
} from '@/shared/navigation/nativeNavigation'
import { getRouteTabsOffer } from '@/shared/navigation/useNativeChromeSlot'

const getBottomBarTop = () => {
  const bar = document.querySelector('[data-back-preview-bar]')
  const rect = bar?.getBoundingClientRect()
  return rect?.height && window.innerHeight
    ? Math.max(0, Math.min(1, rect.top / window.innerHeight))
    : 1
}

const afterPagePaint = (notify: () => void) => {
  let frame = 0
  let readyFrames = 0
  const expiresAt = Date.now() + 2_500
  const check = () => {
    const content =
      document.querySelector('[data-page-scroll]') ?? document.body
    if (Date.now() > expiresAt) return
    const loading = content.querySelectorAll('[data-back-preview-loading]')
    const waiting = Array.from(loading).some(
      (element) =>
        element.hasAttribute('hidden') || element.getClientRects().length > 0,
    )
    readyFrames = waiting ? 0 : readyFrames + 1
    if (readyFrames >= 3) notify()
    else frame = window.requestAnimationFrame(check)
  }
  frame = window.requestAnimationFrame(check)
  return () => window.cancelAnimationFrame(frame)
}

export const useNativeNavigation = () => {
  const { pathname, search, hash, key, state } = useLocation()
  const allowsPreview = canPreviewBackRoute(pathname, state)
  const navigate = useNavigate()
  const historyAction = useNavigationType()
  const pendingBack = useRef<{ id: number; from: string; expiresAt: number }>(
    undefined,
  )
  useLayoutEffect(() => subscribeBackPreviewSession(), [])

  useLayoutEffect(() => {
    const bridge = getNativeNavigation()
    if (!bridge) return
    const documentId = getNavigationDocumentId()
    const stateful = supportsBackState()
    const previewSupported = supportsBackPreview()
    const pending = pendingBack.current
    const backId =
      pending && pending.from !== key && pending.expiresAt > Date.now()
        ? pending.id
        : undefined
    const reportState = (id?: number) =>
      bridge.postMessage(
        encodeWebNavigationMessage({
          type: 'navigation-state',
          documentId,
          key,
          backId: id,
          previewVersion: previewSupported ? 2 : undefined,
          tabs: getRouteTabsOffer(documentId, key),
        }),
      )
    const handlePageHide = () => {
      pendingBack.current = undefined
      bridge.postMessage(
        encodeWebNavigationMessage({
          type: 'navigation-unloading',
          documentId,
        }),
      )
    }
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) reportState()
    }
    if (stateful) {
      if (pending?.from !== key) pendingBack.current = undefined
      reportState(backId)
      window.addEventListener('pagehide', handlePageHide)
      window.addEventListener('pageshow', handlePageShow)
    }
    const guarded = isProtectedBackRoute(pathname)
    const getPreview = () =>
      allowsPreview && hasInAppBackEntry() && !isBackPreviewBlocked()
        ? getBackPreviewId(key)
        : null
    let previewId = getPreview()
    const reportPreview = (id?: number) =>
      bridge.postMessage(
        encodeWebNavigationMessage({
          type: 'preview-route',
          documentId,
          historyAction,
          backId: id,
          key,
          previewId,
          barTop: getBottomBarTop(),
        }),
      )
    const syncPreview = () => {
      const next = getPreview()
      if (next === previewId) return
      previewId = next
      reportPreview()
    }
    let cancelPaint: (() => void) | undefined
    let stopObservingModals: (() => void) | undefined
    if (previewSupported) {
      reportPreview(backId)
      window.addEventListener(BACK_PREVIEW_POLICY_EVENT, syncPreview)
      stopObservingModals = observeModalChanges(syncPreview)
      cancelPaint = afterPagePaint(() =>
        bridge.postMessage(
          encodeWebNavigationMessage({
            type: 'preview-painted',
            documentId,
            key,
            barTop: getBottomBarTop(),
          }),
        ),
      )
    }

    const handleCommand = (event: Event) => {
      const command: unknown = (event as CustomEvent<unknown>).detail
      if (
        !isNativeBackCommand(command) ||
        command.expiresAt <= Date.now() ||
        (command.documentId !== undefined &&
          (command.documentId !== documentId || command.sourceKey !== key)) ||
        (command.previewKey !== undefined &&
          (command.previewKey !== key ||
            (!isBackPreviewBlocked() &&
              (!previewId || getPreview() !== previewId)) ||
            !hasInAppBackEntry()))
      )
        return

      // The URL can change before React Router commits and installs the new guard.
      const current = window.location
      const currentKey = window.history.state?.key
      if (
        current.pathname !== pathname ||
        current.search !== search ||
        current.hash !== hash ||
        (typeof currentKey === 'string' && currentKey !== key)
      )
        return

      const tracked = command.documentId === documentId
      if (tracked)
        pendingBack.current = {
          id: command.id,
          from: key,
          expiresAt: command.expiresAt,
        }
      const decision = dispatchNativeBack()
      let navigating = decision.navigating
      let status: 'handled' | 'root' = 'handled'
      if (!decision.intercepted && !guarded) {
        if (hasInAppBackEntry()) {
          void navigate(-1)
          // These pages can instead open a dialog through their router blocker.
          navigating = allowsPreview
        } else if (pathname !== ROUTES.home) {
          void navigate(ROUTES.home, { replace: true })
          navigating = true
        } else status = 'root'
      }
      if (tracked && !navigating) pendingBack.current = undefined
      bridge.postMessage(
        encodeWebNavigationMessage({
          id: command.id,
          status,
          ...(tracked ? { documentId, sourceKey: key, navigating } : null),
        }),
      )
    }

    window.addEventListener(NATIVE_NAVIGATION_CHANNEL, handleCommand)
    return () => {
      cancelPaint?.()
      stopObservingModals?.()
      window.removeEventListener('pagehide', handlePageHide)
      window.removeEventListener('pageshow', handlePageShow)
      window.removeEventListener(BACK_PREVIEW_POLICY_EVENT, syncPreview)
      window.removeEventListener(NATIVE_NAVIGATION_CHANNEL, handleCommand)
    }
  }, [allowsPreview, hash, historyAction, key, navigate, pathname, search])
}
