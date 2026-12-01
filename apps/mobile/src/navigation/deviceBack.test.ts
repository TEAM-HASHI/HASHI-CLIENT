import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  BACK_REQUEST_TIMEOUT_MS,
  canUseBackPreview,
  createBackRequest,
  createPreviewHandoff,
  getBackViewport,
  isIosBackSwipe,
} from './deviceBack'

afterEach(() => vi.useRealTimers())

describe('device back policy', () => {
  it('enables preview only with a compatible web version and normal motion settings', () => {
    expect(canUseBackPreview(undefined, false)).toBe(false)
    expect(canUseBackPreview(1, false)).toBe(false)
    expect(canUseBackPreview(2, true)).toBe(false)
    expect(canUseBackPreview(2, false)).toBe(true)
  })

  it('serializes Android back until the expected document reports a new location', () => {
    vi.useFakeTimers()
    const back = createBackRequest()
    const timeout = vi.fn()
    const source = { documentId: 'original', key: 'detail' }
    const first = back.start(timeout, source)!
    vi.advanceTimersByTime(500)
    expect(back.start(timeout, source)).toBeNull()
    expect(back.settle(first.id)).toBe(false)
    expect(back.onRoute(first.id, source)).toBe(false)
    expect(
      back.onRoute(first.id, { documentId: 'replacement', key: 'list' }),
    ).toBe(false)
    expect(
      back.onRoute(first.id, { documentId: 'original', key: 'list' }),
    ).toBe(true)
    expect(
      back.start(timeout, { documentId: 'original', key: 'list' }),
    ).not.toBeNull()
  })

  it('does not classify an unversioned reply as a legacy root for a tracked document', () => {
    const back = createBackRequest()
    const tracked = back.start(vi.fn(), { documentId: 'current', key: 'home' })!
    expect(back.settleLegacy(tracked.id)).toBe('downgraded')
    back.cancel()

    const legacy = back.start(vi.fn())!
    expect(back.settleLegacy(tracked.id)).toBeUndefined()
    expect(back.settleLegacy(legacy.id)).toBe('legacy')
  })
  it('cancels a slide if another route arrives before the back request is sent', () => {
    const handoff = createPreviewHandoff()
    handoff.begin('current', 'previous')
    expect(handoff.onRoute('previous', true, vi.fn())).toBe('cancelled')
    expect(handoff.send('current')).toBe(false)
  })

  it('holds only for the expected POP and waits on a separate paint deadline', () => {
    vi.useFakeTimers()
    const handoff = createPreviewHandoff()
    const timeout = vi.fn()
    handoff.begin('current', 'previous')
    expect(handoff.send('current')).toBe(true)
    expect(handoff.onRoute('previous', true, timeout)).toBe('arrived')
    expect(handoff.painted('unrelated')).toBe(false)
    vi.advanceTimersByTime(BACK_REQUEST_TIMEOUT_MS)
    expect(handoff.isActive()).toBe(true)
    expect(timeout).not.toHaveBeenCalled()
    expect(handoff.painted('previous')).toBe(true)
    vi.runAllTimers()
    expect(timeout).not.toHaveBeenCalled()

    handoff.begin('current', 'previous')
    handoff.send('current')
    expect(handoff.onRoute('elsewhere', true, timeout)).toBe('cancelled')
    expect(handoff.isActive()).toBe(false)
  })

  it('releases the handoff when paint does not arrive', () => {
    vi.useFakeTimers()
    const handoff = createPreviewHandoff()
    const timeout = vi.fn()
    handoff.begin('current', 'previous')
    handoff.send('current')
    handoff.onRoute('previous', true, timeout)
    vi.runAllTimers()
    expect(timeout).toHaveBeenCalledOnce()
    expect(handoff.isActive()).toBe(false)
  })
  it('excludes touches at or below the fixed bar using the viewport offset', () => {
    const viewport = getBackViewport(60, 800, 0.9)
    expect(viewport.barHeight).toBeCloseTo(80)
    expect(viewport.canStart(779)).toBe(true)
    expect(viewport.canStart(780)).toBe(false)
    expect(getBackViewport(60, 800, 1).canStart(830)).toBe(true)
  })
  it('times out an unanswered request and accepts a retry without accepting the old reply', () => {
    vi.useFakeTimers()
    const back = createBackRequest()
    const timedOut = vi.fn()
    const first = back.start(timedOut)!
    expect(back.start(timedOut)).toBeNull()

    vi.advanceTimersByTime(BACK_REQUEST_TIMEOUT_MS)
    expect(timedOut).toHaveBeenCalledOnce()

    const retry = back.start(timedOut)!
    expect(back.settle(first.id)).toBe(false)
    expect(back.settle(retry.id)).toBe(true)
    vi.advanceTimersByTime(BACK_REQUEST_TIMEOUT_MS)
    expect(timedOut).toHaveBeenCalledOnce()
  })

  it('invalidates a request immediately when the WebView reloads', () => {
    vi.useFakeTimers()
    const back = createBackRequest()
    const timedOut = vi.fn()
    const beforeReload = back.start(timedOut)!
    back.cancel()
    const afterReload = back.start(timedOut)!

    expect(back.settle(beforeReload.id)).toBe(false)
    expect(back.settle(afterReload.id)).toBe(true)
    vi.advanceTimersByTime(BACK_REQUEST_TIMEOUT_MS)
    expect(timedOut).not.toHaveBeenCalled()
  })

  it('recognizes only a rightward swipe from the left edge on iOS', () => {
    expect(isIosBackSwipe(10, 72, 10)).toBe(true)
    expect(isIosBackSwipe(48, 72, 10)).toBe(false)
    expect(isIosBackSwipe(10, -72, 10)).toBe(false)
    expect(isIosBackSwipe(10, 72, 60)).toBe(false)
    expect(isIosBackSwipe(10, 12, 0)).toBe(false)
  })
})
