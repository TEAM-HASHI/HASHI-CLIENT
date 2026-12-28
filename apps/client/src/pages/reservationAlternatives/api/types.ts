import type { components } from '@/shared/api/generated/openapi'

type Schemas = components['schemas']
type Reservation = Required<
  Pick<
    Schemas['ReservationDetailResponse'],
    | 'reservationId'
    | 'reservationType'
    | 'reserverName'
    | 'restaurantName'
    | 'reservedAt'
    | 'adultCount'
    | 'teenCount'
    | 'childCount'
  >
> & {
  restaurantId?: number | null
  restaurantArea?: string | null
  restaurantFoodCategory?: string | null
  restaurantImageUrl?: string | null
  requestNote?: string | null
}
export type AlternativeRestaurant = Required<
  Pick<Schemas['Restaurant'], 'restaurantId' | 'name'>
> & {
  area?: string
  foodCategory?: string
  rating?: number | null
  imageUrls?: string[] | null
}

export type ReservationAlternativesResponse = Required<
  Pick<
    Schemas['ReservationAlternativesResponse'],
    'expired' | 'sameRestaurantAvailable' | 'rejectedTimes'
  >
> & {
  reservation: Reservation
  alternatives: {
    restaurants: AlternativeRestaurant[]
    rebookedReservationId?: number | null
  }
}

export type RebookStartResponse = Required<
  Pick<Schemas['RebookStartResponse'], 'rejectedTimes'>
> & {
  reservation: Reservation
  rebookToken?: string | null
  rebookedReservationId?: number | null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

export const checkIsReservationAlternativesReservation = (
  value: unknown,
): value is Reservation =>
  isRecord(value) &&
  (value.reservationType === 'STANDARD' ||
    value.reservationType === 'ANYWHERE') &&
  typeof value.restaurantName === 'string' &&
  typeof value.reservationId === 'number' &&
  typeof value.reservedAt === 'string' &&
  typeof value.reserverName === 'string' &&
  typeof value.adultCount === 'number' &&
  typeof value.teenCount === 'number' &&
  typeof value.childCount === 'number'

export const checkIsReservationAlternativesResponse = (
  value: unknown,
): value is ReservationAlternativesResponse =>
  isRecord(value) &&
  checkIsReservationAlternativesReservation(value.reservation) &&
  isRecord(value.alternatives) &&
  Array.isArray(value.alternatives.restaurants) &&
  value.alternatives.restaurants.every(
    (item) =>
      isRecord(item) &&
      typeof item.restaurantId === 'number' &&
      typeof item.name === 'string',
  ) &&
  typeof value.expired === 'boolean' &&
  typeof value.sameRestaurantAvailable === 'boolean' &&
  Array.isArray(value.rejectedTimes) &&
  value.rejectedTimes.every((time) => typeof time === 'string')

export const checkIsRebookStartResponse = (
  value: unknown,
): value is RebookStartResponse =>
  isRecord(value) &&
  checkIsReservationAlternativesReservation(value.reservation) &&
  Array.isArray(value.rejectedTimes) &&
  value.rejectedTimes.every((time) => typeof time === 'string') &&
  (typeof value.rebookedReservationId === 'number' ||
    (typeof value.rebookToken === 'string' && value.rebookToken.length > 0))
