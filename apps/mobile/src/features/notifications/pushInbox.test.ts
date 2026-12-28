import { expect, it } from 'vitest'
import { createPushInbox } from './pushInbox'

const message = (id = 1, messageId?: string) => ({
  messageId,
  data: {
    notificationId: String(id),
    type: 'RESERVATION_CONFIRMED',
    targetId: '42',
    privateBody: 'private',
  },
  notification: { title: 'private', body: 'private' },
})

it('ignores malformed metadata without retaining private notification content', () => {
  const inbox = createPushInbox()
  inbox.receive({ data: { notificationId: '1', type: 'unknown' } })?.()
  inbox.open({ data: { notificationId: '1', type: 'RESERVATION_CONFIRMED' } })
  expect(inbox.getSnapshot()).toEqual({
    receivedRevision: 0,
    receivedNoticeRevision: 0,
    pending: null,
    banner: null,
  })
  inbox.receive(message())?.()
  expect(JSON.stringify(inbox.getSnapshot())).not.toContain('private')
})

it('foreground receipt invalidates without opening; only the banner tap opens', () => {
  const inbox = createPushInbox()
  inbox.setActive(true)
  inbox.receive(message())?.()
  expect(inbox.getSnapshot().receivedRevision).toBe(1)
  expect(inbox.getSnapshot().pending).toBeNull()
  expect(inbox.getSnapshot().banner?.target.notificationId).toBe(1)
  inbox.tapBanner()
  expect(inbox.getSnapshot().pending?.target.notificationId).toBe(1)
  expect(inbox.getSnapshot().banner).toBeNull()
})

it('retains only the points refund marker and never the original copy', () => {
  const inbox = createPushInbox()
  const refund = {
    data: { notificationId: '1', type: 'REFUND_COMPLETED', targetId: '42' },
    notification: {
      title: '사용한 포인트가 반환됐어요',
      body: '예약에 사용한 500P를 돌려드렸어요.',
    },
  }
  inbox.setActive(true)
  inbox.receive(refund)?.()
  inbox.tapBanner()
  expect(inbox.getSnapshot().pending?.target).toEqual({
    notificationId: 1,
    type: 'REFUND_COMPLETED',
    targetId: 42,
    pointRefund: true,
  })
  expect(JSON.stringify(inbox.getSnapshot())).not.toContain(
    refund.notification.title,
  )
  expect(JSON.stringify(inbox.getSnapshot())).not.toContain(
    refund.notification.body,
  )

  inbox.open({
    ...refund,
    data: { ...refund.data, notificationId: '2' },
    notification: { title: '예약 수수료 4,000원이 환불됐어요' },
  })
  expect(inbox.getSnapshot().pending?.target).toEqual({
    notificationId: 2,
    type: 'REFUND_COMPLETED',
    targetId: 42,
  })
})

it('retains the latest explicit tap and ignores ACK for an older tap', () => {
  const inbox = createPushInbox()
  inbox.open(message(1))
  const older = inbox.getSnapshot().pending!
  inbox.open(message(2))
  inbox.acknowledge(older.deliveryId)
  expect(inbox.getSnapshot().pending?.target.notificationId).toBe(2)
  inbox.acknowledge(inbox.getSnapshot().pending!.deliveryId)
  expect(inbox.getSnapshot().pending).toBeNull()
})

it('deduplicates cold-start and opened SDK events even after ACK', () => {
  const inbox = createPushInbox()
  inbox.open(message(1, 'sdk-1'))
  inbox.acknowledge(inbox.getSnapshot().pending!.deliveryId)
  inbox.open(message(1, 'sdk-1'))
  inbox.open(message(2))
  inbox.acknowledge(inbox.getSnapshot().pending!.deliveryId)
  inbox.open(message(2))
  expect(inbox.getSnapshot().pending).toBeNull()
  expect(inbox.getSnapshot().receivedRevision).toBe(2)
})

it('clears the banner on background and clears pending private navigation on logout', () => {
  const inbox = createPushInbox()
  inbox.setActive(true)
  inbox.receive(message())?.()
  inbox.setActive(false)
  expect(inbox.getSnapshot().banner).toBeNull()
  inbox.receive(message(2))?.()
  expect(inbox.getSnapshot().banner).toBeNull()
  inbox.open(message(2))
  inbox.clear()
  inbox.open(message(2))
  expect(inbox.getSnapshot()).toEqual({
    receivedRevision: 0,
    receivedNoticeRevision: 0,
    pending: null,
    banner: null,
  })
})

it('notifies subscribers and bounds duplicate history so old records can be evicted', () => {
  const inbox = createPushInbox()
  let updates = 0
  const stop = inbox.subscribe(() => {
    updates += 1
  })
  inbox.receive(message())
  inbox.receive(message())
  expect(updates).toBe(1)
  stop()
  for (let id = 2; id <= 102; id += 1) inbox.receive(message(id))
  inbox.receive(message())
  expect(inbox.getSnapshot().receivedRevision).toBe(103)
  expect(updates).toBe(1)
})

it('offers and opens public service notices without colliding with a personal notification ID', () => {
  const inbox = createPushInbox()
  inbox.setActive(true)
  inbox.open(message(42))
  const notice = { data: { type: 'SERVICE_NOTICE', targetId: '42' } }
  inbox.receive(notice)?.()
  expect(inbox.getSnapshot().banner?.target).toEqual({
    type: 'SERVICE_NOTICE',
    targetId: 42,
  })
  inbox.tapBanner()
  expect(inbox.getSnapshot().pending?.target).toEqual({
    type: 'SERVICE_NOTICE',
    targetId: 42,
  })
  const deliveryId = inbox.getSnapshot().pending!.deliveryId
  inbox.acknowledge(deliveryId)
  inbox.open(notice)
  expect(inbox.getSnapshot().pending).toBeNull()
})
