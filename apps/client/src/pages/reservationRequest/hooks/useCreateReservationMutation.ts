import { showToast } from '@hashi/hds-ui'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createElement } from 'react'

import { pointQueryKeys } from '@/features/point/queries/pointQueryKeys'
import { myReservationsQueryKeys } from '@/features/reservation'
import {
  assertReservationWriteAllowed,
  ReviewReservationWriteBlocked,
} from '@/features/reservation/reviewReservationAccess'
import { isApiError } from '@/shared/api/apiError'
import { getErrorPresentation } from '@/shared/api/errorPresentation'
import { captureError } from '@/shared/lib/sentry'
import { WarningToastBridgeIcon } from '@/shared/components/WarningToastBridgeIcon'
import { createReservation } from '@/pages/reservationRequest/api/createReservation'
import { rebookReservation } from '@/pages/reservationRequest/api/rebookReservation'

const REBOOK_ERROR_CODES = [
  'RESERVATION-012',
  'RESERVATION-013',
  'RESERVATION-014',
]

export const useCreateReservationMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      draft,
      usedPoint,
    }: Parameters<typeof createReservation>[0]) => {
      assertReservationWriteAllowed()
      return draft.source !== 'anywhere' && draft.rebook
        ? rebookReservation({
            draft: { ...draft, rebook: draft.rebook },
            usedPoint,
          })
        : createReservation({ draft, usedPoint })
    },
    onError: (error) => {
      if (!(error instanceof ReviewReservationWriteBlocked)) captureError(error)
      showToast({
        icon: createElement(WarningToastBridgeIcon, {
          bridgeId: 'warning-triangle-dark',
        }),
        children:
          error instanceof ReviewReservationWriteBlocked
            ? error.message
            : isApiError(error) && REBOOK_ERROR_CODES.includes(error.code)
              ? getErrorPresentation(error).message
              : '예약 진행 중 문제가 발생했어요. 잠시후 다시 시도해주세요',
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: pointQueryKeys.myBalance(),
      })
      queryClient.invalidateQueries({
        queryKey: myReservationsQueryKeys.all,
      })
    },
  })
}
