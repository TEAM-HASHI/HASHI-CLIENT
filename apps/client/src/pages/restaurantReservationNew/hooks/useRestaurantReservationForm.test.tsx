import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ReservationRestaurant } from '@/pages/restaurantReservationNew/hooks/useReservationRestaurant'
import { useRestaurantReservationForm } from '@/pages/restaurantReservationNew/hooks/useRestaurantReservationForm'

const mockLocation = vi.hoisted(() => ({ state: null as unknown }))

vi.mock('react-router-dom', () => ({ useLocation: () => mockLocation }))

const DAYS = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
]
const restaurant: ReservationRestaurant = {
  id: '10',
  name: '하시 스시',
  address: '도쿄도 주오구 긴자 1-1',
  imageUrl: null,
  reservationFee: 4_000,
  reservationIntervalMinutes: 30,
  businessHours: DAYS.map((dayOfWeek) => ({
    dayOfWeek,
    open: '11:00',
    close: '15:00',
    breakStart: null,
    breakEnd: null,
    closed: false,
  })),
}
const rebook = {
  reservationId: '31',
  rejectedTimes: ['2026-06-10T12:00:00'],
  rebookToken: 'token-1',
}
const prefill = {
  restaurantId: '10',
  guestName: '김하시',
  guests: { adult: 2, teen: 0, child: 1 },
  date: '2026-06-10',
  requestNote: '창가 자리',
  rebook,
}

const renderForm = (state: unknown) => {
  mockLocation.state = state

  return renderHook(() => useRestaurantReservationForm({ restaurant }))
}

describe('useRestaurantReservationForm prefill', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 1, 9))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts from a prefill without time', () => {
    const { result } = renderForm({ reservationPrefill: prefill })

    expect(result.current.fields.guestName.value).toBe('김하시')
    expect(result.current.fields.requestNote.value).toBe('창가 자리')
    expect(result.current.guestCounters.map(({ value }) => value)).toEqual([
      2, 0, 1,
    ])
    expect(result.current.calendar.selectedDate).toEqual(new Date(2026, 5, 10))
    expect(result.current.timeSelector.selectedTime).toBeUndefined()
    expect(result.current.submit.canSubmit).toBe(false)
  })

  it('keeps a prefilled time that the date offers', () => {
    const { result } = renderForm({
      reservationPrefill: { ...prefill, time: '13:00' },
    })

    expect(result.current.timeSelector.selectedTime).toBe('13:00')
  })

  it('drops a prefilled time that is not a slot or was rejected', () => {
    expect(
      renderForm({ reservationPrefill: { ...prefill, time: '09:00' } }).result
        .current.timeSelector.selectedTime,
    ).toBeUndefined()
    expect(
      renderForm({ reservationPrefill: { ...prefill, time: '12:00' } }).result
        .current.timeSelector.selectedTime,
    ).toBeUndefined()
  })

  it('drops an unselectable date and shows the current month', () => {
    const { result } = renderForm({
      reservationPrefill: { ...prefill, date: '2026-05-20', time: '13:00' },
    })

    expect(result.current.calendar.selectedDate).toBeUndefined()
    expect(result.current.calendar.visibleMonth).toEqual(new Date(2026, 5, 1))
    expect(result.current.timeSelector.selectedTime).toBeUndefined()
  })

  it('ignores a prefill for another restaurant', () => {
    const { result } = renderForm({
      reservationPrefill: { ...prefill, restaurantId: '11' },
    })

    expect(result.current.fields.guestName.value).toBe('')
    expect(result.current.calendar.selectedDate).toBeUndefined()
  })

  it('disables a rejected slot only on its date', () => {
    const { result } = renderForm({ reservationPrefill: prefill })

    expect(result.current.timeSelector.disabledTimeSlots).toEqual(['12:00'])

    act(() => {
      result.current.timeSelector.onTimeSelect('12:00')
    })
    expect(result.current.timeSelector.selectedTime).toBeUndefined()

    act(() => {
      result.current.calendar.onDateSelect(new Date(2026, 5, 11))
    })
    expect(result.current.timeSelector.disabledTimeSlots).toEqual([])

    act(() => {
      result.current.timeSelector.onTimeSelect('12:00')
    })
    expect(result.current.timeSelector.selectedTime).toBe('12:00')
  })

  it('carries the rebook context into the draft and back through a restored draft', () => {
    const { result } = renderForm({ reservationPrefill: prefill })

    act(() => {
      result.current.timeSelector.onTimeSelect('13:00')
    })
    const draft = result.current.submit.createReservationDraft()

    expect(draft).toMatchObject({ time: '13:00', rebook })

    const restored = renderForm(draft)

    expect(restored.result.current.timeSelector.selectedTime).toBe('13:00')
    expect(restored.result.current.timeSelector.disabledTimeSlots).toEqual([
      '12:00',
    ])
    expect(restored.result.current.submit.createReservationDraft()).toEqual(
      draft,
    )
  })

  it('does not add rebook to a normal draft', () => {
    const { result } = renderForm({
      reservationPrefill: { ...prefill, rebook: undefined, time: '13:00' },
    })

    expect(result.current.submit.createReservationDraft()).not.toHaveProperty(
      'rebook',
    )
  })
})
