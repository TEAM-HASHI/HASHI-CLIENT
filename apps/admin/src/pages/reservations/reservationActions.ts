import type { AdminReservationStatus } from '@/shared/api/reservationApi'
import type { AdminReservationView } from '@/shared/api/reservationViewModel'

const isInProgress = (status: AdminReservationView['reservationStatus']) =>
  status === 'REQUESTED' || status === 'CONTACTING'

export const canManageAlternatives = (reservation: AdminReservationView) =>
  reservation.reservationStatus === 'FAILED' ||
  (isInProgress(reservation.reservationStatus) &&
    reservation.paymentStatus === 'PENDING')

export const canCompleteRefund = (reservation: AdminReservationView) =>
  reservation.reservationStatus === 'CANCELED' &&
  Boolean(reservation.paymentWaitStartedAt) &&
  !reservation.refundedAt &&
  reservation.amount >= 1

export const canChangeReservationStatus = (
  reservation: AdminReservationView,
  target: AdminReservationStatus,
) => {
  const current = reservation.reservationStatus
  if (current === 'UNKNOWN' || target === 'FAILED') return false
  if (current === target) return true
  if (current === 'FAILED') return false

  const pending = reservation.paymentStatus === 'PENDING'
  const paid = reservation.paymentStatus === 'PAID'
  const inProgress = isInProgress(current)
  const correctingPaid = paid && current !== 'CANCELED'

  switch (target) {
    case 'AWAITING_PAYMENT':
      return inProgress && pending && reservation.amount > 0
    case 'CONFIRMED':
      return (
        correctingPaid ||
        (pending &&
          (current === 'AWAITING_PAYMENT' ||
            (inProgress && reservation.amount === 0)))
      )
    case 'REQUESTED':
    case 'CONTACTING':
      return correctingPaid || (inProgress && pending)
    case 'VISITED':
      return current === 'CONFIRMED' && paid
    case 'CANCELED':
      return true
  }
}

export const parsePositiveInteger = (value: string) => {
  const digits = value.trim()
  if (!/^\d+$/.test(digits)) return null
  const number = Number(digits)
  return Number.isSafeInteger(number) && number > 0 ? number : null
}

const seoulDateTime = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Seoul',
})

export const formatReservationInstant = (value: string) => {
  const time = Date.parse(value)
  return Number.isFinite(time) ? seoulDateTime.format(time) : '-'
}
