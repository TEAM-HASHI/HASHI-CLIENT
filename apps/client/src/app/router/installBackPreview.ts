import { resolvePath, type createBrowserRouter } from 'react-router-dom'
import {
  encodeWebNavigationMessage,
  isPreviewCaptureAnswer,
} from '@hashi/mobile-webview-protocol'

import { canPreviewBackRoute } from '@/app/router/protectedBackRoutes'
import {
  getAuthSessionStatus,
  getAuthSessionVersion,
  getAuthSubjectId,
  subscribeAuthSession,
} from '@/shared/auth/authSession'
import {
  getNativeNavigation,
  getNavigationDocumentId,
  isBackPreviewBlocked,
  NATIVE_NAVIGATION_CHANNEL,
  supportsBackPreview,
} from '@/shared/navigation/nativeNavigation'

const CAPTURE_TIMEOUT_MS = 300
const MAX_PREVIEWS = 8
const previews = new Map<string, string>()
let captureEpoch = 0

export const getBackPreviewId = (key: string) => previews.get(key) ?? null

const getPreviewSession = () =>
  [getAuthSessionVersion(), getAuthSessionStatus(), getAuthSubjectId()].join(
    ':',
  )

export const subscribeBackPreviewSession = () => {
  const bridge = getNativeNavigation()
  if (!bridge || !supportsBackPreview()) return

  let session = getPreviewSession()
  return subscribeAuthSession(() => {
    const next = getPreviewSession()
    if (next === session) return
    session = next
    captureEpoch += 1
    previews.clear()
    try {
      bridge.postMessage(
        encodeWebNavigationMessage({
          type: 'preview-clear',
          documentId: getNavigationDocumentId(),
        }),
      )
    } catch {
      // A WebView that is disconnecting must not interrupt auth state updates.
    }
  })
}

const preparePreview = (key: string, signal: AbortSignal) => {
  const bridge = getNativeNavigation()
  if (!bridge || typeof crypto.randomUUID !== 'function')
    return Promise.resolve(null)

  const id = crypto.randomUUID()
  return new Promise<string | null>((resolve) => {
    const finish = (previewId: string | null) => {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
      window.removeEventListener(NATIVE_NAVIGATION_CHANNEL, onMessage)
      resolve(previewId)
    }
    const onAbort = () => finish(null)
    const onMessage = (event: Event) => {
      const reply: unknown = (event as CustomEvent<unknown>).detail
      if (!isPreviewCaptureAnswer(reply) || reply.id !== id) return
      if (reply.type === 'preview-ready') finish(id)
      if (reply.type === 'preview-skipped') finish(null)
    }
    const timer = window.setTimeout(() => finish(null), CAPTURE_TIMEOUT_MS)
    signal.addEventListener('abort', onAbort, { once: true })
    window.addEventListener(NATIVE_NAVIGATION_CHANNEL, onMessage)
    try {
      bridge.postMessage(
        encodeWebNavigationMessage({
          type: 'preview-capture',
          documentId: getNavigationDocumentId(),
          id,
          key,
          expiresAt: Date.now() + CAPTURE_TIMEOUT_MS,
        }),
      )
    } catch {
      finish(null)
    }
  })
}

export const installBackPreview = (
  router: ReturnType<typeof createBrowserRouter>,
) => {
  if (!getNativeNavigation() || !supportsBackPreview()) return

  const navigate = router.navigate
  let generation = 0
  let key = router.state.location.key
  let waitingForCapture: AbortController | undefined
  let pending: { source: string; id: string; epoch: number } | undefined

  router.subscribe(({ location, historyAction }) => {
    if (location.key === key) return
    waitingForCapture?.abort()
    const previousKey = key
    key = location.key
    const previewId =
      historyAction === 'PUSH' &&
      pending?.source === previousKey &&
      pending.epoch === captureEpoch
        ? pending.id
        : historyAction === 'REPLACE'
          ? getBackPreviewId(previousKey)
          : null
    if (historyAction === 'REPLACE') previews.delete(previousKey)
    pending = undefined
    if (previewId && canPreviewBackRoute(location.pathname, location.state)) {
      previews.set(key, previewId)
      if (previews.size > MAX_PREVIEWS)
        previews.delete(previews.keys().next().value!)
    }
  })

  // Capture before the router can replace the visible content with a loading screen.
  router.navigate = (async (to, options) => {
    const operation = ++generation
    waitingForCapture?.abort()
    waitingForCapture = undefined
    pending = undefined
    const source = router.state.location
    const method =
      options && 'formMethod' in options ? options.formMethod : undefined
    const destination =
      to && typeof to !== 'number'
        ? resolvePath(to, source.pathname).pathname
        : null
    if (
      destination &&
      destination !== source.pathname &&
      !options?.replace &&
      (typeof method !== 'string' || method.toLowerCase() === 'get') &&
      !isBackPreviewBlocked() &&
      canPreviewBackRoute(source.pathname, source.state) &&
      canPreviewBackRoute(destination, options?.state)
    ) {
      const browserEntry = window.history.state
      const epoch = captureEpoch
      const controller = new AbortController()
      waitingForCapture = controller
      const previewId = await preparePreview(source.key, controller.signal)
      if (waitingForCapture === controller) waitingForCapture = undefined
      const currentEntry = window.history.state
      if (
        operation !== generation ||
        router.state.location.key !== source.key ||
        browserEntry?.key !== currentEntry?.key ||
        browserEntry?.idx !== currentEntry?.idx
      )
        return
      if (previewId && epoch === captureEpoch && !isBackPreviewBlocked())
        pending = { source: source.key, id: previewId, epoch }
    }
    try {
      await navigate(to, options)
    } finally {
      if (operation === generation) pending = undefined
    }
  }) as typeof navigate
}
