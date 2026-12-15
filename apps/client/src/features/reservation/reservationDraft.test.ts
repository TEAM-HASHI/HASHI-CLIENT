import { describe, expect, it } from 'vitest'
import {
  checkIsReservationRequestDraft,
  getReservationFormPrefill,
} from '@/features/reservation/reservationDraft'

const draft = {
  source: 'anywhere',
  restaurantId: null,
  restaurantName: '식당',
  restaurantAddress: '도쿄',
  restaurantImageUrl: null,
  guestName: '김하시',
  guests: { adult: 1, teen: 0, child: 0 },
  date: '2028-02-29',
  time: '23:59',
}

describe('reservation draft validation', () => {
  it('accepts valid restaurant and anywhere drafts including boundary values', () => {
    expect(checkIsReservationRequestDraft(draft)).toBe(true)
    expect(
      checkIsReservationRequestDraft({
        ...draft,
        guestName: '가'.repeat(50),
        guests: { adult: 100, teen: 100, child: 100 },
        restaurantName: '가'.repeat(100),
        restaurantAddress: '가'.repeat(255),
        requestNote: '가'.repeat(1000),
      }),
    ).toBe(true)
    expect(
      checkIsReservationRequestDraft({
        ...draft,
        source: 'restaurant',
        restaurantId: '1',
        reservationFee: 4000,
      }),
    ).toBe(true)
  })
  it.each([
    { guestName: ' ' },
    { guestName: '가'.repeat(51) },
    ...[-1, 1.5, 101, NaN, Infinity].map((adult) => ({
      guests: { adult, teen: 0, child: 0 },
    })),
    { guests: { adult: 0, teen: 0, child: 0 } },
    ...['2027-02-29', '2026-02-31', '2026-13-01', '2026-1-01', 'invalid'].map(
      (date) => ({ date }),
    ),
    ...['24:00', '12:60', '9:00', 'invalid'].map((time) => ({ time })),
    { requestNote: '가'.repeat(1001) },
    { restaurantName: ' ' },
    { restaurantName: '가'.repeat(101) },
    { restaurantAddress: ' ' },
    { restaurantAddress: '가'.repeat(256) },
  ])('rejects invalid draft fields: %j', (overrides) => {
    expect(checkIsReservationRequestDraft({ ...draft, ...overrides })).toBe(
      false,
    )
  })
})

describe('reservation form prefill', () => {
  const prefill = {
    restaurantId: '10',
    guests: { adult: 2, teen: 0, child: 0 },
    date: '2030-08-01',
  }
  const rebook = {
    reservationId: '31',
    rejectedTimes: ['2030-08-01T18:00:00'],
    rebookToken: 'token-1',
  }

  it('accepts a prefill with and without optional fields', () => {
    expect(getReservationFormPrefill({ reservationPrefill: prefill })).toEqual(
      prefill,
    )

    const full = {
      ...prefill,
      time: '18:00',
      guestName: '김하시',
      requestNote: '창가',
      rebook,
    }

    expect(getReservationFormPrefill({ reservationPrefill: full })).toEqual(
      full,
    )
  })

  it.each([
    null,
    {},
    { reservationPrefill: null },
    { reservationPrefill: { ...prefill, restaurantId: 'abc' } },
    { reservationPrefill: { ...prefill, restaurantId: '0' } },
    {
      reservationPrefill: {
        ...prefill,
        guests: { adult: 0, teen: 0, child: 0 },
      },
    },
    { reservationPrefill: { ...prefill, date: '2030-02-31' } },
    { reservationPrefill: { ...prefill, time: '25:00' } },
    { reservationPrefill: { ...prefill, guestName: ' ' } },
    { reservationPrefill: { ...prefill, requestNote: '가'.repeat(1001) } },
    {
      reservationPrefill: {
        ...prefill,
        rebook: { ...rebook, reservationId: 'x' },
      },
    },
    {
      reservationPrefill: {
        ...prefill,
        rebook: { ...rebook, rejectedTimes: [1] },
      },
    },
  ])('rejects an invalid prefill: %j', (state) => {
    expect(getReservationFormPrefill(state)).toBeNull()
  })

  it('accepts a restaurant draft with a rebook context only when it is valid', () => {
    const restaurantDraft = {
      ...draft,
      source: 'restaurant',
      restaurantId: '1',
      reservationFee: 4000,
    }

    expect(checkIsReservationRequestDraft({ ...restaurantDraft, rebook })).toBe(
      true,
    )
    expect(
      checkIsReservationRequestDraft({
        ...restaurantDraft,
        rebook: { ...rebook, reservationId: '0' },
      }),
    ).toBe(false)
  })
})
