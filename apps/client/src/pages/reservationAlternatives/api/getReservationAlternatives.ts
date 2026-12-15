import { request } from '@/shared/api/request'

import {
  checkIsReservationAlternativesResponse,
  type ReservationAlternativesResponse,
} from '@/pages/reservationAlternatives/api/types'

export const getReservationAlternatives = async (reservationId: number) => {
  const response = await request<ReservationAlternativesResponse>(
    `api/v1/reservations/${reservationId}/alternatives`,
  )

  if (!checkIsReservationAlternativesResponse(response)) {
    throw new Error('Reservation alternatives response is invalid')
  }

  return response
}
