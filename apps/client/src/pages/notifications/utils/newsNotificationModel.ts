import type { NotificationData } from '@/features/notification/types'
import type { NewsNotificationTypes } from '@/pages/notifications/types'

const kinds = {
  RESERVATION_REQUESTED: 'reservationRequested',
  RESERVATION_REREQUESTED: 'newTimeRequested',
  RESERVATION_CONTACTING: 'reservationChecking',
  PAYMENT_REQUESTED: 'paymentRequested',
  PAYMENT_DEADLINE_REMINDER: 'paymentReminder',
  REFUND_COMPLETED: 'feeRefunded',
  RESERVATION_CONFIRMED: 'reservationConfirmed',
  RESERVATION_UNAVAILABLE: 'reservationUnavailable',
  ALTERNATIVE_RESERVATION_FAILED: 'alternativeReservationUnavailable',
  VISIT_REMINDER: 'visitReminder',
  RESERVATION_CANCELED_BY_USER: 'canceledByUser',
  RESERVATION_CANCELED_BY_RESTAURANT: 'canceledByRestaurant',
  RESERVATION_PAYMENT_EXPIRED: 'paymentExpired',
  REVIEW_REQUESTED: 'reviewRequested',
  POINT_REWARDED: 'pointsGranted',
} as const satisfies Record<
  NotificationData['type'],
  NewsNotificationTypes['kind']
>

export const toNewsNotification = (
  data: NotificationData,
): NewsNotificationTypes => ({
  id: String(data.notificationId),
  kind: kinds[data.type],
  title: data.title,
  description: data.body,
  createdAt: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(
    data.createdAt,
  )
    ? `${data.createdAt}+09:00`
    : data.createdAt,
  isRead: data.read,
  targetId: data.targetId,
})
