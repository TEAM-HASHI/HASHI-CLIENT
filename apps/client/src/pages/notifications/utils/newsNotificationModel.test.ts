import { describe, expect, it } from 'vitest'
import { toNewsNotification } from '@/pages/notifications/utils/newsNotificationModel'
import type { NotificationData } from '@/features/notification/types'

const data: NotificationData = {
  notificationId: 7,
  type: 'RESERVATION_REQUESTED',
  title: '발송 제목',
  body: '발송 본문',
  targetId: 42,
  read: false,
  createdAt: '2026-12-13T12:00:00',
}
describe('news response model', () => {
  it.each([
    ['RESERVATION_REQUESTED', 'reservationRequested'],
    ['RESERVATION_REREQUESTED', 'newTimeRequested'],
    ['RESERVATION_CONTACTING', 'reservationChecking'],
    ['PAYMENT_REQUESTED', 'paymentRequested'],
    ['PAYMENT_DEADLINE_REMINDER', 'paymentReminder'],
    ['REFUND_COMPLETED', 'feeRefunded'],
    ['RESERVATION_CONFIRMED', 'reservationConfirmed'],
    ['RESERVATION_UNAVAILABLE', 'reservationUnavailable'],
    ['ALTERNATIVE_RESERVATION_FAILED', 'alternativeReservationUnavailable'],
    ['VISIT_REMINDER', 'visitReminder'],
    ['RESERVATION_CANCELED_BY_USER', 'canceledByUser'],
    ['RESERVATION_CANCELED_BY_RESTAURANT', 'canceledByRestaurant'],
    ['RESERVATION_PAYMENT_EXPIRED', 'paymentExpired'],
    ['REVIEW_REQUESTED', 'reviewRequested'],
    ['POINT_REWARDED', 'pointsGranted'],
  ] as const)('maps %s to %s without replacing sent content', (type, kind) => {
    expect(toNewsNotification({ ...data, type })).toMatchObject({
      id: '7',
      kind,
      title: '발송 제목',
      description: '발송 본문',
      targetId: 42,
      isRead: false,
    })
  })
  it('interprets japanClock timestamps independently of the device timezone', () => {
    expect(Date.parse(toNewsNotification(data).createdAt)).toBe(
      Date.parse('2026-12-13T03:00:00Z'),
    )
  })
  it('preserves explicit timezone offsets and nullable targets', () => {
    expect(
      toNewsNotification({
        ...data,
        createdAt: '2026-12-13T12:00:00Z',
        targetId: null,
      }),
    ).toMatchObject({ createdAt: '2026-12-13T12:00:00Z', targetId: null })
  })
})
