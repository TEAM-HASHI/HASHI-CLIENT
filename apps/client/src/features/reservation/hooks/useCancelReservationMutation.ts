import { showToast } from '@hashi/hds-ui'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { pointQueryKeys } from '@/features/point/queries/pointQueryKeys'
import { cancelReservation } from '@/features/reservation/api/cancelReservation'
import { syncCanceledReservationCache } from '@/features/reservation/queries/syncCanceledReservationCache'
import {
  assertReservationWriteAllowed,
  ReviewReservationWriteBlocked,
} from '@/features/reservation/reviewReservationAccess'
import { captureError } from '@/shared/lib/sentry'

type CancelReservationResult = Awaited<ReturnType<typeof cancelReservation>>

interface UseCancelReservationMutationParams {
  onCanceled?: (result: CancelReservationResult) => void | Promise<void>
}

export const useCancelReservationMutation = ({
  onCanceled,
}: UseCancelReservationMutationParams = {}) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (reservationId: number) => {
      assertReservationWriteAllowed()
      return cancelReservation(reservationId)
    },
    onError: (...args) => {
      const [error] = args
      if (error instanceof ReviewReservationWriteBlocked) {
        showToast({ children: error.message })
        return
      }
      return queryClient.getDefaultOptions().mutations?.onError?.(...args)
    },
    onSuccess: async (result) => {
      try {
        await onCanceled?.(result)
      } catch (error) {
        captureError(error)
      }

      await Promise.all([
        syncCanceledReservationCache(queryClient, result.reservation),
        queryClient.invalidateQueries({ queryKey: pointQueryKeys.myBalance() }),
      ])
      showToast({ children: result.message })
    },
  })
}
