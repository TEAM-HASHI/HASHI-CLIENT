import { afterEach, expect, it, vi } from 'vitest'
import { pushInbox } from './pushInbox'
import { usePushBanner } from './usePushBanner'

const { cleanups } = vi.hoisted(() => ({ cleanups: [] as (() => void)[] }))
vi.mock('react', () => ({
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read(),
  useEffect: (effect: () => (() => void) | undefined) => {
    const stop = effect()
    if (stop) cleanups.push(stop)
  },
}))
afterEach(() => {
  cleanups.splice(0).forEach((stop) => stop())
  pushInbox.clear()
  vi.useRealTimers()
})
it('expires a foreground banner without turning receipt into a tap', () => {
  vi.useFakeTimers()
  pushInbox.setActive(true)
  pushInbox.receive({
    data: { notificationId: 300, type: 'POINT_REWARDED' },
  })?.()
  const banner = usePushBanner()
  expect(banner).not.toBeNull()
  vi.advanceTimersByTime(5_000)
  expect(pushInbox.getSnapshot().banner).toBeNull()
  expect(pushInbox.getSnapshot().pending).toBeNull()
})
it('dismisses an active banner without navigating', () => {
  pushInbox.setActive(true)
  pushInbox.receive({
    data: { notificationId: 301, type: 'POINT_REWARDED' },
  })?.()
  pushInbox.dismissBanner()
  expect(usePushBanner()).toBeNull()
  expect(pushInbox.getSnapshot().pending).toBeNull()
})
