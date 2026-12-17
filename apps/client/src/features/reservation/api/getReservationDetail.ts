import type { components } from '@/shared/api/generated/openapi'
import { request } from '@/shared/api/request'

type ReservationDetailSchema =
  components['schemas']['ReservationDetailResponse']

export type ReservationDetailResponse = Omit<
  ReservationDetailSchema,
  'depositAccount'
> & {
  depositAccount?: ReservationDetailSchema['depositAccount'] | null
}

export const getReservationDetail = async (reservationId: number) => {
  const reservationDetail = await request<ReservationDetailResponse>(
    `api/v1/reservations/${reservationId}`,
  )

  if (!reservationDetail) {
    throw new Error('Reservation detail response data is empty')
  }

  return reservationDetail
}
