import { showToast } from '@hashi/hds-ui'
import { useMutation } from '@tanstack/react-query'

import {
  assertReservationWriteAllowed,
  ReviewReservationWriteBlocked,
} from '@/features/reservation/reviewReservationAccess'
import {
  checkIsRebookExpiredError,
  startReservationRebook,
} from '@/pages/reservationAlternatives/api/startReservationRebook'
import { getErrorPresentation } from '@/shared/api/errorPresentation'
import { captureError } from '@/shared/lib/sentry'

// 만료(410)는 페이지가 만료 화면으로 전환하므로 토스트를 띄우지 않는다.
// onError를 직접 지정해 전역 mutation 토스트와 중복되지 않게 한다.
export const useStartRebookMutation = () =>
  useMutation({
    mutationFn: (reservationId: number) => {
      assertReservationWriteAllowed()
      return startReservationRebook(reservationId)
    },
    onError: (error) => {
      if (checkIsRebookExpiredError(error)) return
      if (error instanceof ReviewReservationWriteBlocked) {
        showToast({ children: error.message })
        return
      }

      captureError(error)
      showToast({ children: getErrorPresentation(error).message })
    },
  })
