import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'

import { getReservationAlternatives } from '@/pages/reservationAlternatives/api/getReservationAlternatives'
import { checkIsNotFoundError, isApiError } from '@/shared/api/apiError'
import { reservationAlternativesQueryKeys } from '@/pages/reservationAlternatives/queries/reservationAlternativesQueryKeys'

export const reservationAlternativesQueryOptions = (reservationId: number) =>
  queryOptions({
    // 없거나 내 예약이 아닌 경우(404), 실패 상태가 아닌 경우(RESERVATION-009)는 null로 NotFound를 보여준다.
    queryFn: async () => {
      try {
        return await getReservationAlternatives(reservationId)
      } catch (error) {
        if (
          checkIsNotFoundError(error) ||
          (isApiError(error) && error.code === 'RESERVATION-009')
        )
          return null

        throw error
      }
    },
    gcTime: 0,
    staleTime: 0,
    queryKey: reservationAlternativesQueryKeys.detail(reservationId),
  })

export const useReservationAlternativesQuery = (reservationId: number) =>
  useSuspenseQuery(reservationAlternativesQueryOptions(reservationId))
