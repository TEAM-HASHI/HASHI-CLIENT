import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import {
  Alert,
  AccessibilityInfo,
  BackHandler,
  Platform,
  useWindowDimensions,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import {
  isWebNavigationMessage,
  NATIVE_NAVIGATION_CHANNEL,
  type NativeNavigationCommand,
} from '@hashi/mobile-webview-protocol'
import type {
  ChromeOffer,
  ChromeSlot,
} from '@hashi/mobile-webview-protocol/chrome'

import {
  createBackRequest,
  canUseBackPreview,
  createPreviewHandoff,
  getBackViewport,
  isBackEdge,
  isIosBackSwipe,
  type BackLocation,
} from './deviceBack'
import { useBackPreview } from './useBackPreview'
import { getNavigationTarget } from '../webview/webviewNavigation'
import { normalizeWebViewTextScale } from '../webview/webviewTextScale'

const injectNavigation = (
  view: WebView,
  origin: string,
  detail: NativeNavigationCommand,
) => {
  view.injectJavaScript(
    `if (window.top === window && location.origin === ${JSON.stringify(origin)}) { window.dispatchEvent(new CustomEvent(${JSON.stringify(NATIVE_NAVIGATION_CHANNEL)}, { detail: ${JSON.stringify(detail)} })); } true;`,
  )
}

export const useDeviceNavigation = (
  webUrl: string | null,
  hasError: boolean,
  view: RefObject<WebView | null>,
) => {
  const touchStart = useRef<{ x: number; y: number; barHeight: number } | null>(
    null,
  )
  const gestureKey = useRef<string>(undefined)
  const [handoff] = useState(createPreviewHandoff)
  const navigation = useRef<BackLocation & { previewVersion?: number }>(
    undefined,
  )
  const [reduceMotion, setReduceMotion] = useState(true)
  const barTop = useRef(1)
  const laidOutChrome = useRef(new Set<ChromeSlot>())
  const [layout, setLayout] = useState({ y: 0, height: 0 })
  const { width, fontScale } = useWindowDimensions()
  const previewTextScale = normalizeWebViewTextScale(fontScale)
  const previousPreviewTextScale = useRef(previewTextScale)
  const { surface, scene, holding, offset, visibility, ...preview } =
    useBackPreview()
  const clearHistory = preview.clearHistory
  const clearScene = preview.clearScene
  const [backRequest] = useState(createBackRequest)
  const origin = webUrl ? new URL(webUrl).origin : ''

  const reset = () => {
    navigation.current = undefined
    backRequest.cancel()
    touchStart.current = null
    gestureKey.current = undefined
    handoff.cancel()
    barTop.current = 1
    laidOutChrome.current.clear()
    preview.reset()
  }

  const clearPreviewHistory = useCallback(() => {
    if (Platform.OS !== 'ios') return
    if (handoff.isActive()) backRequest.cancel()
    handoff.cancel()
    touchStart.current = null
    gestureKey.current = undefined
    clearHistory()
  }, [backRequest, clearHistory, handoff])

  useEffect(() => {
    if (
      Platform.OS !== 'ios' ||
      previousPreviewTextScale.current === previewTextScale
    )
      return
    previousPreviewTextScale.current = previewTextScale
    clearPreviewHistory()
  }, [clearPreviewHistory, previewTextScale])

  const onMessage = ({ nativeEvent }: WebViewMessageEvent) => {
    try {
      if (getNavigationTarget(nativeEvent.url, origin) !== 'internal') return
      const reply: unknown = JSON.parse(nativeEvent.data)
      if (!isWebNavigationMessage(reply)) return
      if (reply.type === 'navigation-state' && !hasError) {
        const previous = navigation.current
        if (previous && previous.documentId !== reply.documentId) reset()
        if (previous?.key !== reply.key) laidOutChrome.current.clear()
        navigation.current = {
          documentId: reply.documentId,
          key: reply.key,
          previewVersion: reply.previewVersion,
        }
        if (!handoff.isActive()) {
          const completed =
            typeof reply.backId === 'number' &&
            backRequest.onRoute(reply.backId, navigation.current)
          if (!completed && previous && previous.key !== reply.key)
            backRequest.cancel()
        }
        return
      }
      const current = navigation.current
      if (reply.type === 'navigation-unloading') {
        if (
          Platform.OS === 'android' &&
          current?.documentId === reply.documentId
        ) {
          navigation.current = undefined
          backRequest.cancel()
        }
        return
      }
      if (
        reply.type === 'preview-clear' &&
        current &&
        reply.documentId === current.documentId
      ) {
        clearPreviewHistory()
        return
      }
      if (
        Platform.OS === 'ios' &&
        !hasError &&
        current &&
        'key' in reply &&
        reply.documentId === current.documentId &&
        reply.key === current.key
      ) {
        if (reply.type === 'preview-route') {
          barTop.current = reply.barTop ?? 1
          const routeChanged = !preview.isCurrentRoute(reply.key)
          if (routeChanged) {
            touchStart.current = null
            gestureKey.current = undefined
          }
          if (!routeChanged && reply.previewId === null) {
            handoff.cancelBeforeSend(reply.key)
            gestureKey.current = undefined
          }
          const arrival = handoff.onRoute(
            reply.key,
            reply.historyAction === 'POP' &&
              typeof reply.backId === 'number' &&
              backRequest.onRoute(reply.backId, current),
            preview.clearScene,
          )
          if (arrival !== 'ignored') backRequest.cancel()
          preview.onRoute(
            reply.key,
            canUseBackPreview(current.previewVersion, reduceMotion)
              ? reply.previewId
              : null,
            arrival === 'arrived',
          )
          return
        }
        if (reply.type === 'preview-painted') {
          if (!preview.isCurrentRoute(reply.key)) return
          barTop.current = reply.barTop ?? barTop.current
          if (handoff.painted(reply.key, barTop.current < 1))
            preview.clearScene()
          return
        }
        const instance = view.current
        if (reply.type === 'preview-capture' && instance) {
          if (!canUseBackPreview(current.previewVersion, reduceMotion)) {
            injectNavigation(instance, origin, {
              type: 'preview-skipped',
              id: reply.id,
            })
            return
          }
          void preview.take(
            reply.key,
            reply.id,
            reply.expiresAt,
            (detail) => {
              if (view.current === instance)
                injectNavigation(instance, origin, detail)
            },
            width,
            layout.height,
            [...laidOutChrome.current],
          )
          return
        }
      }
      if (reply.type !== undefined || reply.navigating === true) return
      const source =
        typeof reply.documentId === 'string' &&
        typeof reply.sourceKey === 'string'
          ? { documentId: reply.documentId, key: reply.sourceKey }
          : undefined
      if (source) {
        if (
          current?.documentId !== source.documentId ||
          current?.key !== source.key ||
          !backRequest.settle(reply.id, source)
        )
          return
      } else {
        const mode = backRequest.settleLegacy(reply.id)
        if (!mode) return
        if (mode === 'downgraded') {
          // Do not act on an unversioned root answer from a replacement document.
          reset()
          return
        }
      }
      if (handoff.isActive()) {
        handoff.cancel()
        preview.clearScene()
      }
      if (
        reply.status === 'root' &&
        Platform.OS === 'android' &&
        !hasError &&
        view.current
      )
        BackHandler.exitApp()
    } catch {
      // Ignore malformed messages and messages from an unknown document.
    }
  }

  const onChromeReady = useCallback(
    ({ documentId, key, model }: ChromeOffer) => {
      const current = navigation.current
      if (current?.documentId !== documentId || current.key !== key) return
      const slot = model.kind === 'tabs' ? 'tabs' : 'header'
      laidOutChrome.current.add(slot)
      if (handoff.chromeReady(key, slot)) clearScene()
    },
    [clearScene, handoff],
  )

  const requestBack = useCallback(
    (previewKey?: string, onTimeout?: () => void) => {
      const instance = view.current
      const from = navigation.current
      if (!instance || hasError || !from) return
      const request = backRequest.start(() => {
        handoff.cancel()
        onTimeout?.()
        if (view.current === instance)
          Alert.alert(
            '뒤로가기를 처리하지 못했어요',
            '화면의 뒤로가기 버튼을 이용하거나 잠시 후 다시 시도해주세요.',
          )
      }, from)
      if (!request) return
      injectNavigation(instance, origin, {
        type: 'back',
        ...request,
        previewKey,
        documentId: from.documentId,
        sourceKey: from.key,
      })
      return true
    },
    [backRequest, handoff, hasError, origin, view],
  )

  useEffect(() => {
    if (Platform.OS !== 'ios') return
    let active = true
    let receivedChange = false
    const update = (enabled: boolean) => {
      if (!active) return
      setReduceMotion(enabled)
      if (enabled) {
        if (handoff.isActive()) backRequest.cancel()
        handoff.cancel()
        clearHistory()
      }
    }
    const listener = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        receivedChange = true
        update(enabled)
      },
    )
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!receivedChange) update(enabled)
      })
      .catch(() => {})
    return () => {
      active = false
      listener.remove()
    }
  }, [backRequest, clearHistory, handoff])

  useEffect(() => {
    return () => {
      handoff.cancel()
      backRequest.cancel()
    }
  }, [backRequest, handoff, hasError])

  useEffect(() => {
    if (Platform.OS !== 'android') return
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!view.current || hasError || !navigation.current) return false
      requestBack()
      return true
    })
    return () => listener.remove()
  }, [hasError, requestBack, view])

  const onStartShouldSetResponderCapture = (event: GestureResponderEvent) => {
    const { pageX, pageY, touches } = event.nativeEvent
    const viewport = getBackViewport(layout.y, layout.height, barTop.current)
    touchStart.current = null
    if (
      Platform.OS === 'ios' &&
      !hasError &&
      navigation.current &&
      !handoff.isActive() &&
      touches.length === 1 &&
      viewport.canStart(pageY) &&
      isBackEdge(pageX)
    ) {
      touchStart.current = { x: pageX, y: pageY, barHeight: viewport.barHeight }
    }
    return false
  }

  const onMoveShouldSetResponderCapture = (event: GestureResponderEvent) => {
    const start = touchStart.current
    const { pageX, pageY, touches } = event.nativeEvent
    return Boolean(
      Platform.OS === 'ios' &&
      !hasError &&
      !handoff.isActive() &&
      start &&
      view.current &&
      touches.length === 1 &&
      isIosBackSwipe(start.x, pageX - start.x, pageY - start.y, 12),
    )
  }

  const onResponderGrant = (event: GestureResponderEvent) => {
    const start = touchStart.current
    if (!start) return
    const canAnimate = canUseBackPreview(
      navigation.current?.previewVersion,
      reduceMotion,
    )
    gestureKey.current = canAnimate
      ? preview.startDrag(start.barHeight, width, layout.height)
      : undefined
    if (gestureKey.current)
      preview.move(gestureKey.current, event.nativeEvent.pageX - start.x, width)
  }

  const onResponderMove = (event: GestureResponderEvent) => {
    const start = touchStart.current
    if (event.nativeEvent.touches.length !== 1) {
      touchStart.current = null
      preview.clearScene()
      return
    }
    if (start && gestureKey.current) {
      preview.move(gestureKey.current, event.nativeEvent.pageX - start.x, width)
    }
  }

  const onResponderRelease = (event: GestureResponderEvent) => {
    const start = touchStart.current
    touchStart.current = null
    const key = gestureKey.current
    gestureKey.current = undefined
    const { pageX, pageY } = event.nativeEvent
    const complete =
      start && isIosBackSwipe(start.x, pageX - start.x, pageY - start.y)
    if (key && !preview.isCurrentRoute(key)) return
    const destination = key ? preview.getDestination(key) : undefined
    if (key && destination && preview.isReady(key)) {
      const restore = () => preview.finish(key, 0, preview.clearScene)
      if (!complete) restore()
      else {
        handoff.begin(
          key,
          destination.key,
          destination.chrome.filter(
            (slot) => slot !== 'tabs' || start?.barHeight === 0,
          ),
        )
        preview.finish(key, width, () => {
          if (!handoff.send(key)) return
          preview.hold()
          if (!requestBack(key, preview.clearScene)) {
            handoff.cancel()
            restore()
          }
        })
      }
    } else {
      preview.clearScene()
      if (complete) requestBack()
    }
  }

  const onResponderTerminate = () => {
    if (gestureKey.current && preview.isReady(gestureKey.current))
      preview.finish(gestureKey.current, 0, preview.clearScene)
    else preview.clearScene()
    touchStart.current = null
    gestureKey.current = undefined
  }

  return {
    reset,
    onMessage,
    getCurrentLocation: () => navigation.current,
    clearPreviewHistory,
    previewSurface: surface,
    previewScene: scene,
    previewHolding: holding,
    previewVisibility: visibility,
    previewHeight: layout.height,
    previewOffset: offset,
    onPreviewImageLoad: preview.onImageLoad,
    onChromeReady,
    onPreviewLayout: ({ nativeEvent }: LayoutChangeEvent) => {
      if (Platform.OS !== 'ios') return
      const { y, height } = nativeEvent.layout
      setLayout({ y, height })
    },
    gestureHandlers: {
      onStartShouldSetResponderCapture,
      onMoveShouldSetResponderCapture,
      onResponderGrant,
      onResponderMove,
      onResponderRelease,
      onResponderTerminate,
    },
  }
}
