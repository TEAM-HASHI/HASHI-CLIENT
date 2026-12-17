import { isPointRefundNotification } from '@hashi/mobile-webview-protocol/push'

import type { NotificationData } from '@/features/notification/types'
import type {
  NewsNotificationTypes,
  NewsNotificationSelectionTypes,
} from '@/pages/notifications/types'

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

export const toNewsNotificationSelection = (
  data: Pick<NotificationData, 'notificationId' | 'type' | 'targetId'> & {
    title?: string
    pointRefund?: true
  },
  isRead = false,
): NewsNotificationSelectionTypes => ({
  id: String(data.notificationId),
  kind: kinds[data.type],
  targetId: data.targetId,
  isRead,
  ...(data.type === 'REFUND_COMPLETED' &&
  (data.pointRefund || isPointRefundNotification(data.type, data.title))
    ? { pointRefund: true as const }
    : {}),
})

export const toNewsNotification = (
  data: NotificationData,
): NewsNotificationTypes => ({
  ...toNewsNotificationSelection(data, data.read),
  title: data.title,
  description: data.body,
  createdAt: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(
    data.createdAt,
  )
    ? `${data.createdAt}+09:00`
    : data.createdAt,
})
