import type { ReservationDetailResponse } from '@/features/reservation/api/getReservationDetail'
import { createReservationReceiptInfoItems } from '@/features/reservation/utils/createReservationReceiptInfoItems'
import {
  formatReservationDate,
  formatReservationMonthDay,
} from '@/features/reservation/utils/formatReservation'
import type {
  ReservationProgressStep,
  ReservationReceiptInfoItem,
} from '@/pages/reservationDetail/types'

type ReservationStatus = NonNullable<
  ReservationDetailResponse['reservationStatus']
>

const formatAmount = (amount: number | undefined) => {
  if (amount === undefined) {
    return '-'
  }

  return `${amount.toLocaleString()}원`
}

const getStepStatuses = (
  reservationStatus: ReservationStatus | undefined,
): Record<ReservationProgressStep['id'], ReservationProgressStep['status']> => {
  if (reservationStatus === 'REQUESTED') {
    return {
      received: 'current',
      contacting: 'pending',
      confirmed: 'pending',
    }
  }

  if (reservationStatus === 'CONFIRMED' || reservationStatus === 'VISITED') {
    return {
      received: 'completed',
      contacting: 'completed',
      confirmed: 'completed',
    }
  }

  return {
    received: 'completed',
    contacting: 'current',
    confirmed: 'pending',
  }
}

const createReservationProgressSteps = (
  reservationDetail: ReservationDetailResponse,
): ReservationProgressStep[] => {
  const stepStatuses = getStepStatuses(reservationDetail.reservationStatus)
  const isAwaitingPayment =
    reservationDetail.reservationStatus === 'AWAITING_PAYMENT'
  const confirmExpectedDate = isAwaitingPayment
    ? null
    : formatReservationMonthDay(reservationDetail.confirmExpectedAt)
  const confirmationDescription = isAwaitingPayment
    ? '입금 확인 후 예약 결과를 알려드릴게요'
    : '식당 확인 후 예약 결과를 알려드릴게요'

  return [
    {
      id: 'received',
      title: '예약 접수',
      description: '예약 요청이 접수되었어요',
      requestedAt:
        formatReservationMonthDay(reservationDetail.receivedAt) ?? undefined,
      status: stepStatuses.received,
    },
    {
      id: 'contacting',
      title: isAwaitingPayment ? '입금 대기 중' : '식당 컨택 중',
      description: isAwaitingPayment
        ? '수수료 입금 확인을 기다리고 있어요'
        : '식당에 예약 가능 여부를 확인하고 있어요',
      status: stepStatuses.contacting,
    },
    {
      id: 'confirmed',
      title: '예약 확정',
      description:
        stepStatuses.confirmed === 'completed'
          ? '예약이 성공적으로 확정되었어요'
          : confirmationDescription,
      requestedAt:
        stepStatuses.confirmed === 'pending' && confirmExpectedDate
          ? `예정 ${confirmExpectedDate}`
          : undefined,
      status: stepStatuses.confirmed,
    },
  ]
}

const createReceiptInfoItems = (
  reservationDetail: ReservationDetailResponse,
): ReservationReceiptInfoItem[] => [
  ...createReservationReceiptInfoItems(reservationDetail),
  {
    label: '수수료',
    value: formatAmount(reservationDetail.amount),
  },
]

export const createReservationDetailViewModel = (
  reservationDetail: ReservationDetailResponse,
) => ({
  requestedDate: formatReservationDate(reservationDetail.receivedAt) ?? '-',
  reservationProgressSteps: createReservationProgressSteps(reservationDetail),
  reservationReceiptInfoItems: createReceiptInfoItems(reservationDetail),
  reservationRestaurant: {
    name: reservationDetail.restaurantName ?? '-',
    localName: reservationDetail.restaurantNameJa ?? '',
    imageSrc: reservationDetail.restaurantImageUrl ?? undefined,
  },
})
