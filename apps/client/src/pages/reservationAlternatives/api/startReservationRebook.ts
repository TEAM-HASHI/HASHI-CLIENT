import { checkHasHttpStatus, isApiError } from '@/shared/api/apiError'
import { request } from '@/shared/api/request'

import {
  checkIsRebookStartResponse,
  type RebookStartResponse,
} from '@/pages/reservationAlternatives/api/types'

export const startReservationRebook = async (reservationId: number) => {
  const response = await request<RebookStartResponse>(
    `api/v1/reservations/${reservationId}/rebook/start`,
    { method: 'post' },
  )

  if (!checkIsRebookStartResponse(response)) {
    throw new Error('Rebook start response is invalid')
  }

  return response
}

export const checkIsRebookExpiredError = (error: unknown) =>
  checkHasHttpStatus(error) &&
  error.status === 410 &&
  isApiError(error) &&
  error.code === 'RESERVATION-013'
