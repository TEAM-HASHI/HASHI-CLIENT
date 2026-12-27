import type {
  NewsNotificationSelectionTypes,
  NotificationDestinationTypes,
} from '@/pages/notifications/types'
import { HttpStatusError } from '@/shared/api/apiError'

const KOREAN_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export const formatNotificationTime = (
  createdAt: string,
  now: number,
): string => {
  const timestamp = Date.parse(createdAt)
  if (!Number.isFinite(timestamp) || !Number.isFinite(now)) return '-'
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000))
  if (seconds < 60) return '방금 전'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}분 전`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}시간 전`
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}일 전`
  const parts = KOREAN_DATE_FORMATTER.formatToParts(timestamp)
  return ['year', 'month', 'day']
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join('.')
}

export interface NotificationCurrentTarget {
  reservationStatus?: string
  paymentDeadline?: string | null
  reviewable?: boolean
  restaurantId?: number
  now?: number
}

export const getNotificationDestination = (
  notification: NewsNotificationSelectionTypes,
  target: NotificationCurrentTarget = {},
): NotificationDestinationTypes => {
  if (
    notification.kind === 'pointsGranted' ||
    (notification.kind === 'feeRefunded' && notification.pointRefund)
  )
    return { kind: 'mypage' }
  if (
    notification.kind === 'canceledByUser' ||
    notification.kind === 'canceledByRestaurant' ||
    notification.kind === 'paymentExpired'
  )
    return { kind: 'canceledReservations' }
  const reservationId = notification.targetId
  if (
    !Number.isSafeInteger(reservationId) ||
    reservationId === null ||
    reservationId <= 0
  )
    throw new HttpStatusError(404)
  const id = String(reservationId)
  if (notification.kind === 'alternativeReservationUnavailable')
    return { kind: 'reservationFailure', reservationId: id }
  if (notification.kind === 'reservationUnavailable')
    return { kind: 'reservationAlternatives', reservationId: id }
  if (
    target.reservationStatus === 'CANCELED' ||
    (target.reservationStatus === 'FAILED' &&
      (notification.kind === 'reservationRequested' ||
        notification.kind === 'reservationChecking'))
  )
    return { kind: 'canceledReservations' }
  if (
    notification.kind === 'paymentRequested' ||
    notification.kind === 'paymentReminder'
  ) {
    const awaiting =
      target.reservationStatus === 'AWAITING_PAYMENT' &&
      !!target.paymentDeadline &&
      Date.parse(target.paymentDeadline) > (target.now ?? Date.now())
    return {
      kind: awaiting ? 'paymentInfo' : 'reservationDetail',
      reservationId: id,
    }
  }
  if (
    notification.kind === 'reviewRequested' &&
    target.reviewable &&
    target.restaurantId
  )
    return {
      kind: 'reviewWrite',
      reservationId: id,
      restaurantId: String(target.restaurantId),
    }
  return { kind: 'reservationDetail', reservationId: id }
}
