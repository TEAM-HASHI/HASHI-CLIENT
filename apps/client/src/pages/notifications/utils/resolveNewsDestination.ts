import {
  getReservationDetail,
  type ReservationDetailResponse,
} from '@/features/reservation/api/getReservationDetail'
import {
  getReviewContext,
  type ReviewContextData,
} from '@/features/review/api/getReviewContext'
import type {
  NewsNotificationSelectionTypes,
  NotificationDestinationTypes,
} from '@/pages/notifications/types'
import { getNotificationDestination } from '@/pages/notifications/utils/notificationNews'
import { HttpStatusError } from '@/shared/api/apiError'

export interface ResolvedNewsDestination {
  destination: NotificationDestinationTypes
  reservation?: { id: number; data: ReservationDetailResponse }
  reviewContext?: { id: number; data: ReviewContextData }
}

export const resolveNewsDestination = async (
  notification: NewsNotificationSelectionTypes,
): Promise<ResolvedNewsDestination> => {
  if (notification.kind === 'pointsGranted')
    return { destination: getNotificationDestination(notification) }
  const id = notification.targetId
  if (!Number.isSafeInteger(id) || id === null || id <= 0)
    throw new HttpStatusError(404)
  if (
    notification.kind === 'paymentRequested' ||
    notification.kind === 'paymentReminder'
  ) {
    const reservation = await getReservationDetail(id)
    return {
      destination: getNotificationDestination(notification, {
        reservationStatus: reservation.reservationStatus,
        paymentDeadline: reservation.paymentDeadline,
      }),
      reservation: { id, data: reservation },
    }
  }
  if (notification.kind === 'reviewRequested') {
    const review = await getReviewContext(id)
    return {
      destination: getNotificationDestination(notification, {
        reviewable: review.reviewable,
        restaurantId: review.restaurantId,
      }),
      reviewContext: { id, data: review },
    }
  }
  return { destination: getNotificationDestination(notification) }
}
