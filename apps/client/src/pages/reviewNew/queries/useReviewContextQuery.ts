import { useQuery } from '@tanstack/react-query'

import { getReviewContext } from '@/features/review/api/getReviewContext'
import { reviewContextQueryKeys } from '@/features/review/queries/reviewContextQueryKeys'

export const useReviewContextQuery = (reservationId: number | null) => {
  return useQuery({
    queryKey:
      reservationId === null
        ? reviewContextQueryKeys.contexts()
        : reviewContextQueryKeys.context(reservationId),
    queryFn: () => {
      if (reservationId === null) {
        throw new Error('reservationId가 필요합니다.')
      }

      return getReviewContext(reservationId)
    },
    enabled: reservationId !== null,
    throwOnError: false,
  })
}
