import {
  ANYWHERE_RESTAURANT_NAME_MAX_LENGTH,
  ANYWHERE_RESTAURANT_ADDRESS_MAX_LENGTH,
} from '@/features/reservation/constants/anywhereReservation'

type GuestType = 'adult' | 'teen' | 'child'

export type ReservationGuestCounts = Record<GuestType, number>

interface ReservationRequestDraftBase {
  restaurantName: string
  guestName: string
  guests: ReservationGuestCounts
  date: string
  time: string
  requestNote?: string
}

// 실패한 예약을 같은 식당에 다시 요청할 때 폼과 요청 화면을 따라다니는 값.
export interface ReservationRebookContext {
  reservationId: string
  // 서버가 준 값 그대로다. 예: '2030-08-01T18:00:00'
  rejectedTimes: string[]
  rebookToken?: string
}

// 예약 실패 대안 화면이 예약하기 화면에 미리 채워 넘기는 값.
// location.state의 reservationPrefill 키에 담는다.
export interface ReservationFormPrefill {
  restaurantId: string
  guests: ReservationGuestCounts
  date: string
  time?: string
  guestName?: string
  requestNote?: string
  rebook?: ReservationRebookContext
}

export type RestaurantReservationRequestDraft = ReservationRequestDraftBase & {
  source?: 'restaurant'
  restaurantId: string
  restaurantAddress: string
  restaurantImageUrl: string | null
  reservationFee: number
  rebook?: ReservationRebookContext
}

export type AnywhereReservationRequestDraft = ReservationRequestDraftBase & {
  source: 'anywhere'
  restaurantId: null
  restaurantAddress: string
  restaurantImageUrl: null
}

export type ReservationRequestDraft =
  | RestaurantReservationRequestDraft
  | AnywhereReservationRequestDraft

const checkIsRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null
}

const checkIsNumber = (value: unknown): value is number => {
  return typeof value === 'number' && Number.isFinite(value)
}

const checkIsReservationGuestCounts = (
  value: unknown,
): value is ReservationGuestCounts => {
  return (
    checkIsRecord(value) &&
    [value.adult, value.teen, value.child].every(
      (count) =>
        checkIsNumber(count) &&
        Number.isInteger(count) &&
        count >= 0 &&
        count <= 100,
    ) &&
    Number(value.adult) + Number(value.teen) + Number(value.child) > 0
  )
}

const checkIsTextWithinLimit = (
  value: unknown,
  maxLength: number,
): value is string =>
  typeof value === 'string' &&
  value.trim().length > 0 &&
  value.trim().length <= maxLength

const checkIsDate = (value: unknown): value is string => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number(value.slice(0, 4)) < 1
  )
    return false
  const date = new Date(`${value}T00:00:00Z`)
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}

const checkIsTime = (value: unknown): value is string =>
  typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)

const checkHasReservationRequestBaseFields = (
  value: Record<string, unknown>,
) => {
  return (
    typeof value.restaurantName === 'string' &&
    checkIsTextWithinLimit(value.guestName, 50) &&
    checkIsReservationGuestCounts(value.guests) &&
    checkIsDate(value.date) &&
    checkIsTime(value.time) &&
    (value.requestNote === undefined ||
      (typeof value.requestNote === 'string' &&
        value.requestNote.length <= 1_000))
  )
}

const checkIsNullableString = (value: unknown) => {
  return value === null || typeof value === 'string'
}

const checkIsPositiveIntegerText = (value: unknown): value is string =>
  typeof value === 'string' &&
  Number.isSafeInteger(Number(value)) &&
  Number(value) > 0

const checkIsReservationRebookContext = (
  value: unknown,
): value is ReservationRebookContext =>
  checkIsRecord(value) &&
  checkIsPositiveIntegerText(value.reservationId) &&
  Array.isArray(value.rejectedTimes) &&
  value.rejectedTimes.every((time) => typeof time === 'string') &&
  (value.rebookToken === undefined || typeof value.rebookToken === 'string')

export const getReservationFormPrefill = (
  state: unknown,
): ReservationFormPrefill | null => {
  const prefill = checkIsRecord(state) ? state.reservationPrefill : undefined

  if (
    !checkIsRecord(prefill) ||
    !checkIsPositiveIntegerText(prefill.restaurantId) ||
    !checkIsReservationGuestCounts(prefill.guests) ||
    !checkIsDate(prefill.date) ||
    (prefill.time !== undefined && !checkIsTime(prefill.time)) ||
    (prefill.guestName !== undefined &&
      !checkIsTextWithinLimit(prefill.guestName, 50)) ||
    (prefill.requestNote !== undefined &&
      (typeof prefill.requestNote !== 'string' ||
        prefill.requestNote.length > 1_000)) ||
    (prefill.rebook !== undefined &&
      !checkIsReservationRebookContext(prefill.rebook))
  ) {
    return null
  }

  return prefill as unknown as ReservationFormPrefill
}

const checkIsRestaurantReservationRequestDraft = (
  value: unknown,
): value is RestaurantReservationRequestDraft => {
  const restaurantId = checkIsRecord(value)
    ? Number(value.restaurantId)
    : Number.NaN

  return (
    checkIsRecord(value) &&
    (value.source === undefined || value.source === 'restaurant') &&
    typeof value.restaurantId === 'string' &&
    Number.isSafeInteger(restaurantId) &&
    restaurantId > 0 &&
    checkHasReservationRequestBaseFields(value) &&
    typeof value.restaurantAddress === 'string' &&
    checkIsNullableString(value.restaurantImageUrl) &&
    checkIsNumber(value.reservationFee) &&
    value.reservationFee >= 0 &&
    (value.rebook === undefined ||
      checkIsReservationRebookContext(value.rebook))
  )
}

const checkIsAnywhereReservationRequestDraft = (
  value: unknown,
): value is AnywhereReservationRequestDraft => {
  return (
    checkIsRecord(value) &&
    value.source === 'anywhere' &&
    value.restaurantId === null &&
    typeof value.restaurantAddress === 'string' &&
    value.restaurantImageUrl === null &&
    checkIsTextWithinLimit(
      value.restaurantName,
      ANYWHERE_RESTAURANT_NAME_MAX_LENGTH,
    ) &&
    checkIsTextWithinLimit(
      value.restaurantAddress,
      ANYWHERE_RESTAURANT_ADDRESS_MAX_LENGTH,
    ) &&
    checkHasReservationRequestBaseFields(value)
  )
}

export const checkIsReservationRequestDraft = (
  value: unknown,
): value is ReservationRequestDraft => {
  return (
    checkIsRestaurantReservationRequestDraft(value) ||
    checkIsAnywhereReservationRequestDraft(value)
  )
}
