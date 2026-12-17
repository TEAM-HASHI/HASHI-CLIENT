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

export interface ResolvedNewsDestination {
  destination: NotificationDestinationTypes
  reservation?: { id: number; data: ReservationDetailResponse }
  reviewContext?: { id: number; data: ReviewContextData }
}

export const resolveNewsDestination = async (
  notification: NewsNotificationSelectionTypes,
): Promise<ResolvedNewsDestination> => {
  const destination = getNotificationDestination(notification)
  if (destination.kind !== 'reservationDetail') return { destination }

  const id = Number(destination.reservationId)
  const data = await getReservationDetail(id)
  const reservation = { id, data }
  const currentTarget = {
    reservationStatus: data.reservationStatus,
    paymentDeadline: data.paymentDeadline,
  }
  const currentDestination = getNotificationDestination(
    notification,
    currentTarget,
  )
  if (currentDestination.kind === 'canceledReservations')
    return { destination: currentDestination }

  if (notification.kind === 'reviewRequested') {
    const review = await getReviewContext(id)
    return {
      destination: getNotificationDestination(notification, {
        ...currentTarget,
        reviewable: review.reviewable,
        restaurantId: review.restaurantId,
      }),
      reservation,
      reviewContext: { id, data: review },
    }
  }
  return { destination: currentDestination, reservation }
}
