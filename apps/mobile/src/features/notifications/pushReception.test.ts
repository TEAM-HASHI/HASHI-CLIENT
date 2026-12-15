import { expect, it } from 'vitest'
import { createPushInbox } from './pushInbox'
import { subscribePushEvents, type PushEventSource } from './pushReception'

const useSource = (
  readPermission = () => Promise.resolve({ status: 'granted' }),
) => {
  let foreground: Parameters<PushEventSource['onMessage']>[0] = () => {}
  let opened: Parameters<PushEventSource['onOpened']>[0] = () => {}
  const initial = Promise.withResolvers<{
    data: unknown
    messageId?: string
  } | null>()
  let stops = 0
  const source: PushEventSource = {
    onMessage: (listener) => {
      foreground = listener
      return () => {
        stops += 1
      }
    },
    onOpened: (listener) => {
      opened = listener
      return () => {
        stops += 1
      }
    },
    getInitial: () => initial.promise,
    readPermission,
  }
  return {
    source,
    initial,
    foreground: (id: number) =>
      foreground({ data: { notificationId: id, type: 'POINT_REWARDED' } }),
    opened: (id: number) =>
      opened({ data: { notificationId: id, type: 'POINT_REWARDED' } }),
    openedNotice: (id: number) =>
      opened({
        messageId: `service-${id}`,
        data: { type: 'SERVICE_NOTICE', targetId: String(id) },
      }),
    stops: () => stops,
  }
}

it('subscribes foreground, background tap and cold-start without opening on mere receipt', async () => {
  const transport = useSource()
  const inbox = createPushInbox()
  inbox.setActive(true)
  subscribePushEvents(transport.source, inbox)
  transport.foreground(1)
  await Promise.resolve()
  expect(inbox.getSnapshot().pending).toBeNull()
  expect(inbox.getSnapshot().banner?.target.notificationId).toBe(1)
  transport.opened(2)
  const deliveryId = inbox.getSnapshot().pending!.deliveryId
  transport.initial.resolve({
    data: { notificationId: 2, type: 'POINT_REWARDED' },
  })
  await transport.initial.promise
  expect(inbox.getSnapshot().pending?.deliveryId).toBe(deliveryId)
})

it('stops SDK listeners and ignores a late initial notification after unmount', async () => {
  const transport = useSource()
  const inbox = createPushInbox()
  const stop = subscribePushEvents(transport.source, inbox)
  stop()
  transport.initial.resolve({
    data: { notificationId: 3, type: 'POINT_REWARDED' },
  })
  await transport.initial.promise
  expect(transport.stops()).toBe(2)
  expect(inbox.getSnapshot().pending).toBeNull()
})

it('does not restore a stale cold-start tap after explicit logout', async () => {
  const transport = useSource()
  const inbox = createPushInbox()
  subscribePushEvents(transport.source, inbox)
  inbox.clear()
  transport.initial.resolve({
    data: { notificationId: 4, type: 'POINT_REWARDED' },
  })
  await transport.initial.promise
  expect(inbox.getSnapshot().pending).toBeNull()
})

it.each(['sdk-open', 'banner-tap'] as const)(
  'keeps a newer %s when an older initial notification resolves late',
  async (action) => {
    const transport = useSource()
    const inbox = createPushInbox()
    inbox.setActive(true)
    subscribePushEvents(transport.source, inbox)
    if (action === 'sdk-open') transport.opened(20)
    else {
      transport.foreground(20)
      await Promise.resolve()
      inbox.tapBanner()
    }
    const newer = inbox.getSnapshot().pending
    transport.initial.resolve({
      data: { notificationId: 10, type: 'POINT_REWARDED' },
    })
    await transport.initial.promise
    expect(inbox.getSnapshot().pending).toEqual(newer)
    expect(inbox.getSnapshot().pending?.target.notificationId).toBe(20)
  },
)

it('retains a cold-start public service notice and deduplicates its opened callback after ACK', async () => {
  const transport = useSource()
  const inbox = createPushInbox()
  subscribePushEvents(transport.source, inbox)
  transport.initial.resolve({
    messageId: 'service-42',
    data: { type: 'SERVICE_NOTICE', targetId: '42' },
  })
  await transport.initial.promise
  expect(inbox.getSnapshot().pending?.target).toEqual({
    type: 'SERVICE_NOTICE',
    targetId: 42,
  })
  inbox.acknowledge(inbox.getSnapshot().pending!.deliveryId)
  transport.openedNotice(42)
  expect(inbox.getSnapshot().pending).toBeNull()
})

it('does not restore an older initial tap after a newer explicit tap was acknowledged', async () => {
  const transport = useSource()
  const inbox = createPushInbox()
  subscribePushEvents(transport.source, inbox)
  transport.opened(21)
  inbox.acknowledge(inbox.getSnapshot().pending!.deliveryId)
  transport.initial.resolve({
    data: { notificationId: 11, type: 'POINT_REWARDED' },
  })
  await transport.initial.promise
  expect(inbox.getSnapshot().pending).toBeNull()
})

it.each(['denied', 'undetermined', 'failure'])(
  'updates unread state immediately without displaying a banner when permission is %s',
  async (status) => {
    const permission = Promise.withResolvers<{ status: string }>()
    const transport = useSource(() => permission.promise)
    const inbox = createPushInbox()
    inbox.setActive(true)
    subscribePushEvents(transport.source, inbox)
    transport.foreground(30)
    expect(inbox.getSnapshot().receivedRevision).toBe(1)
    expect(inbox.getSnapshot().pending).toBeNull()
    expect(inbox.getSnapshot().banner).toBeNull()
    if (status === 'failure') permission.reject(new Error('OS unavailable'))
    else permission.resolve({ status })
    await permission.promise.catch(() => undefined)
    expect(inbox.getSnapshot().banner).toBeNull()
    expect(inbox.getSnapshot().pending).toBeNull()
  },
)

it('displays a foreground banner only after current OS permission is granted', async () => {
  const permission = Promise.withResolvers<{ status: string }>()
  const transport = useSource(() => permission.promise)
  const inbox = createPushInbox()
  inbox.setActive(true)
  subscribePushEvents(transport.source, inbox)
  transport.foreground(31)
  expect(inbox.getSnapshot().banner).toBeNull()
  permission.resolve({ status: 'granted' })
  await permission.promise
  expect(inbox.getSnapshot().banner?.target.notificationId).toBe(31)
  expect(inbox.getSnapshot().pending).toBeNull()
})

it('keeps the latest foreground message when permission checks finish out of order', async () => {
  const first = Promise.withResolvers<{ status: string }>()
  const second = Promise.withResolvers<{ status: string }>()
  const permissions = [first.promise, second.promise]
  const transport = useSource(() => permissions.shift()!)
  const inbox = createPushInbox()
  inbox.setActive(true)
  subscribePushEvents(transport.source, inbox)
  transport.foreground(32)
  transport.foreground(33)
  second.resolve({ status: 'granted' })
  await second.promise
  first.resolve({ status: 'granted' })
  await first.promise
  expect(inbox.getSnapshot().banner?.target.notificationId).toBe(33)
  expect(inbox.getSnapshot().receivedRevision).toBe(2)
})

it.each(['background', 'logout', 'explicit-open'] as const)(
  'does not restore a banner after %s while its permission check was pending',
  async (action) => {
    const permission = Promise.withResolvers<{ status: string }>()
    const transport = useSource(() => permission.promise)
    const inbox = createPushInbox()
    inbox.setActive(true)
    subscribePushEvents(transport.source, inbox)
    transport.foreground(34)
    if (action === 'background') {
      inbox.setActive(false)
      inbox.setActive(true)
    } else if (action === 'logout') inbox.clear()
    else transport.opened(35)
    permission.resolve({ status: 'granted' })
    await permission.promise
    expect(inbox.getSnapshot().banner).toBeNull()
    expect(inbox.getSnapshot().pending?.target.notificationId ?? null).toBe(
      action === 'explicit-open' ? 35 : null,
    )
  },
)
