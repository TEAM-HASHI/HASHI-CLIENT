import type { ChromeSlot } from '@hashi/mobile-webview-protocol/chrome'

const LEFT_EDGE_WIDTH = 22
const BACK_REQUEST_COOLDOWN_MS = 350
export const BACK_REQUEST_TIMEOUT_MS = 1_500
const BACK_PAINT_TIMEOUT_MS = 2_750

export const isBackEdge = (x: number) => x >= 0 && x <= LEFT_EDGE_WIDTH

export type BackLocation = { documentId: string; key: string }

export const canUseBackPreview = (version: unknown, reduceMotion: boolean) =>
  version === 2 && !reduceMotion

export const getBackViewport = (
  top: number,
  height: number,
  barTop: number,
) => ({
  barHeight: height * (1 - barTop),
  canStart: (y: number) =>
    y >= top && (height <= 0 || y < top + height * barTop),
})

export const isIosBackSwipe = (
  startX: number,
  dx: number,
  dy: number,
  distance = 64,
) => isBackEdge(startX) && dx >= distance && dx > Math.abs(dy) * 1.5

export const createBackRequest = () => {
  let nextId = 0
  let lastStartedAt: number | undefined
  let pending:
    | {
        id: number
        expiresAt: number
        from?: BackLocation
        timer: ReturnType<typeof setTimeout>
      }
    | undefined

  const clearPending = () => {
    if (pending) clearTimeout(pending.timer)
    pending = undefined
  }
  const isCurrent = (id: number) =>
    pending?.id === id && Date.now() < pending.expiresAt

  return {
    start(onTimeout: () => void, from?: BackLocation) {
      const now = Date.now()
      if (
        pending ||
        (lastStartedAt !== undefined &&
          now - lastStartedAt < BACK_REQUEST_COOLDOWN_MS)
      )
        return null
      lastStartedAt = now
      const id = ++nextId
      const expiresAt = now + BACK_REQUEST_TIMEOUT_MS
      const timer = setTimeout(() => {
        if (pending?.id !== id) return
        pending = undefined
        onTimeout()
      }, BACK_REQUEST_TIMEOUT_MS)
      pending = { id, expiresAt, from, timer }
      return { id, expiresAt }
    },
    settle(id: number, from?: BackLocation) {
      if (
        !isCurrent(id) ||
        pending?.from?.documentId !== from?.documentId ||
        pending?.from?.key !== from?.key
      )
        return false
      clearPending()
      return true
    },
    settleLegacy(id: number) {
      if (!isCurrent(id)) return undefined
      const mode = pending?.from ? 'downgraded' : 'legacy'
      clearPending()
      return mode
    },
    onRoute(id: number, destination: BackLocation) {
      const from = pending?.from
      if (
        !isCurrent(id) ||
        !from ||
        from.documentId !== destination.documentId ||
        from.key === destination.key
      )
        return false
      clearPending()
      return true
    },
    cancel() {
      clearPending()
      lastStartedAt = undefined
    },
  }
}

export const createPreviewHandoff = () => {
  let current:
    | {
        from: string
        to: string
        phase: 'sliding' | 'sent' | 'painting'
        pagePainted: boolean
        pendingChrome: Set<ChromeSlot>
      }
    | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const cancel = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    current = undefined
  }
  const finishIfReady = () => {
    if (
      current?.phase !== 'painting' ||
      !current.pagePainted ||
      current.pendingChrome.size > 0
    )
      return false
    cancel()
    return true
  }

  return {
    isActive: () => current !== undefined,
    begin(from: string, to: string, waitForChrome: readonly ChromeSlot[] = []) {
      cancel()
      current = {
        from,
        to,
        phase: 'sliding',
        pagePainted: false,
        pendingChrome: new Set(waitForChrome),
      }
    },
    cancelBeforeSend(from: string) {
      if (current?.phase === 'sliding' && current.from === from) cancel()
    },
    send(from: string) {
      if (current?.phase !== 'sliding' || current.from !== from) return false
      current.phase = 'sent'
      return true
    },
    onRoute(key: string, isPop: boolean, onPaintTimeout: () => void) {
      if (!current) return 'ignored'
      if (current.phase === 'painting' && key === current.to) return 'ignored'
      if (current.phase !== 'painting' && key === current.from) return 'ignored'
      if (current.phase !== 'sent' || key !== current.to || !isPop) {
        cancel()
        return 'cancelled'
      }
      current.phase = 'painting'
      timer = setTimeout(() => {
        cancel()
        onPaintTimeout()
      }, BACK_PAINT_TIMEOUT_MS)
      return 'arrived'
    },
    painted(key: string, hasFixedBar = true) {
      if (current?.phase !== 'painting' || current.to !== key) return false
      current.pagePainted = true
      if (!hasFixedBar) current.pendingChrome.delete('tabs')
      return finishIfReady()
    },
    chromeReady(key: string, slot: ChromeSlot) {
      if (!current || current.phase === 'sliding' || current.to !== key)
        return false
      current.pendingChrome.delete(slot)
      return finishIfReady()
    },
    cancel,
  }
}
