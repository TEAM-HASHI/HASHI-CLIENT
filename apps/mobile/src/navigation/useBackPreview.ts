import { useCallback, useRef, useState, type ComponentRef } from 'react'
import { Animated, PixelRatio, Platform, type View } from 'react-native'
import { captureRef } from 'react-native-view-shot'
import type { PreviewCaptureAnswer } from '@hashi/mobile-webview-protocol'
import type { ChromeSlot } from '@hashi/mobile-webview-protocol/chrome'

type Capture = { key: string; uri: string; chrome: readonly ChromeSlot[] }
type Inject = (detail: PreviewCaptureAnswer) => void
type Scene = { id: number; before: string; current: string; barHeight: number }
const MAX_PREVIEWS = 8
// Data URI lengths include the base64 overhead; cap encoded and decoded sizes separately.
const MAX_PREVIEW_CHARS = 2_000_000
const MAX_CAPTURE_EDGE = 1_120

export const BACK_PREVIEW_USER_AGENT =
  Platform.OS === 'ios' ? ' HASHIBackPreview/2' : ''

export const useBackPreview = () => {
  const surface = useRef<ComponentRef<typeof View>>(null)
  const routeKey = useRef<string>(undefined)
  const captures = useRef(new Map<string, Capture>())
  const capture = useRef<symbol>(undefined)
  const previous = useRef<Capture>(undefined)
  const sceneId = useRef(0)
  const gesture = useRef<{
    key: string
    id: number
    loaded: Set<'before' | 'current'>
  }>(undefined)
  const [scene, setScene] = useState<Scene>()
  const [holding, setHolding] = useState(false)
  const [offset] = useState(() => new Animated.Value(0))
  const [visibility] = useState(() => new Animated.Value(0))

  const clearScene = useCallback(() => {
    gesture.current = undefined
    visibility.setValue(0)
    offset.stopAnimation()
    offset.setValue(0)
    setHolding(false)
    setScene(undefined)
  }, [offset, visibility])

  const clearHistory = useCallback(() => {
    clearScene()
    capture.current = undefined
    previous.current = undefined
    captures.current.clear()
  }, [clearScene])

  const reset = () => {
    clearHistory()
    routeKey.current = undefined
  }

  const onRoute = (
    key: string,
    previewId: string | null,
    retainScene: boolean,
  ) => {
    const snapshot = previewId ? captures.current.get(previewId) : undefined
    const next = snapshot?.key === key ? undefined : snapshot
    if (routeKey.current === key && previous.current === next) return
    if (!retainScene) clearScene()
    capture.current = undefined
    routeKey.current = key
    previous.current = next
  }

  const captureSurface = (
    target: NonNullable<typeof surface.current>,
    width: number,
    height: number,
  ) => {
    const scale = Math.min(
      1,
      MAX_CAPTURE_EDGE / (PixelRatio.get() * Math.max(width, height)),
    )
    return captureRef(target, {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      format: 'jpg',
      quality: 0.75,
      result: 'data-uri',
    })
  }

  const startDrag = (barHeight: number, width: number, height: number) => {
    const key = routeKey.current
    const target = surface.current
    const before = previous.current
    if (!key || !target || !before || width <= 0 || height <= 0) return
    clearScene()
    const operation = {
      id: ++sceneId.current,
      key,
      loaded: new Set<'before' | 'current'>(),
    }
    gesture.current = operation
    void captureSurface(target, width, height)
      .then((current) => {
        if (
          gesture.current === operation &&
          current &&
          current.length <= MAX_PREVIEW_CHARS
        )
          setScene({ id: operation.id, before: before.uri, current, barHeight })
      })
      .catch(() => {
        // Without two ready images, the existing back request still works.
      })
    return key
  }

  const take = async (
    key: string,
    id: string,
    expiresAt: number,
    inject: Inject,
    width: number,
    height: number,
    chrome: readonly ChromeSlot[] = [],
  ) => {
    const target = surface.current
    if (Date.now() >= expiresAt) return
    const skip = () => inject({ type: 'preview-skipped', id })
    if (!target || routeKey.current !== key || width <= 0 || height <= 0) {
      skip()
      return
    }
    const operation = Symbol()
    capture.current = operation
    try {
      const data = await captureSurface(target, width, height)
      if (capture.current !== operation || Date.now() >= expiresAt) return
      if (!data || data.length > MAX_PREVIEW_CHARS) {
        skip()
        return
      }
      const history = captures.current
      history.set(id, { key, uri: data, chrome })
      let cacheSize = [...history.values()].reduce(
        (size, entry) => size + entry.uri.length,
        0,
      )
      while (history.size > MAX_PREVIEWS || cacheSize > MAX_PREVIEW_CHARS) {
        const oldest = history.keys().next().value!
        cacheSize -= history.get(oldest)!.uri.length
        history.delete(oldest)
      }
      inject({ type: 'preview-ready', id })
    } catch {
      if (capture.current === operation && Date.now() < expiresAt) skip()
    }
  }

  const move = (key: string, distance: number, width: number) => {
    if (gesture.current?.key === key)
      offset.setValue(Math.max(0, Math.min(distance, width)))
  }

  const finish = (key: string, distance: number, complete?: () => void) => {
    const current = gesture.current
    if (current?.key !== key) return
    Animated.timing(offset, {
      toValue: distance,
      duration: 150,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && gesture.current === current) complete?.()
    })
  }

  return {
    surface,
    scene,
    holding,
    offset,
    visibility,
    reset,
    clearHistory,
    onRoute,
    isCurrentRoute: (key: string) => routeKey.current === key,
    take,
    move,
    finish,
    clearScene,
    startDrag,
    getDestination: (key: string) =>
      routeKey.current === key ? previous.current : undefined,
    hold: () => setHolding(true),
    onImageLoad: (id: number, part: 'before' | 'current') => {
      if (gesture.current?.id !== id) return
      gesture.current.loaded.add(part)
      if (gesture.current.loaded.size === 2) visibility.setValue(1)
    },
    isReady: (key: string) =>
      gesture.current?.key === key && gesture.current.loaded.size === 2,
  }
}
