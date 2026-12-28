import { request } from '@/shared/api'
import { checkHasReservationId } from '@/pages/reservationRequest/api/createReservation'
import type { components } from '@/shared/api/generated/openapi'

import type {
  ReservationRebookContext,
  RestaurantReservationRequestDraft,
} from '@/features/reservation/reservationDraft'

type ReservationResponse = components['schemas']['ReservationResponse']

type RebookReservationRequest =
  components['schemas']['RebookReservationRequest']

interface RebookReservationParams {
  draft: RestaurantReservationRequestDraft & {
    rebook: ReservationRebookContext
  }
  usedPoint: number
}

export const rebookReservation = async ({
  draft,
  usedPoint,
}: RebookReservationParams) => {
  const requestNote = draft.requestNote?.trim()
  const requestBody: RebookReservationRequest = {
    reservedAt: `${draft.date}T${draft.time}:00`,
    usedPoint,
    amount: draft.reservationFee - usedPoint,
    reserverName: draft.guestName,
    adultCount: draft.guests.adult,
    teenCount: draft.guests.teen,
    childCount: draft.guests.child,
    ...(requestNote ? { requestNote } : {}),
    ...(draft.rebook.rebookToken
      ? { rebookToken: draft.rebook.rebookToken }
      : {}),
  }

  const response = await request<ReservationResponse>(
    `/api/v1/reservations/${draft.rebook.reservationId}/rebook`,
    { json: requestBody, method: 'post' },
  )

  if (!checkHasReservationId(response)) {
    throw new Error('예약 생성 응답에 예약 ID가 없습니다.')
  }

  return response
}
