import { describe, expect, it, vi } from 'vitest'

import { getReservationAlternatives } from '@/pages/reservationAlternatives/api/getReservationAlternatives'
import {
  checkIsRebookExpiredError,
  startReservationRebook,
} from '@/pages/reservationAlternatives/api/startReservationRebook'
import { ApiError } from '@/shared/api/apiError'
import { request } from '@/shared/api/request'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))

const mockedRequest = vi.mocked(request)
const reservation = {
  reservationId: 12,
  reservationType: 'STANDARD',
  restaurantName: '테스트 식당',
  reserverName: '김하시',
  reservedAt: '2030-11-12T18:00:00',
  adultCount: 2,
  teenCount: 0,
  childCount: 0,
}

describe('reservation alternatives api', () => {
  it('대안 조회를 GET으로 요청한다', async () => {
    const response = {
      reservation,
      alternatives: { restaurants: [] },
      expired: false,
      sameRestaurantAvailable: true,
      rejectedTimes: [],
    }
    mockedRequest.mockResolvedValue(response)

    await expect(getReservationAlternatives(12)).resolves.toEqual(response)
    expect(mockedRequest).toHaveBeenCalledWith(
      'api/v1/reservations/12/alternatives',
    )
  })

  it('잘못된 대안 응답은 거부한다', async () => {
    mockedRequest.mockResolvedValue({ reservation })

    await expect(getReservationAlternatives(12)).rejects.toThrow()
  })

  it('재요청 시작을 body 없이 POST로 요청한다', async () => {
    const response = { reservation, rejectedTimes: [], rebookToken: 't' }
    mockedRequest.mockResolvedValue(response)

    await expect(startReservationRebook(12)).resolves.toEqual(response)
    expect(mockedRequest).toHaveBeenCalledWith(
      'api/v1/reservations/12/rebook/start',
      { method: 'post' },
    )
  })

  it('410 RESERVATION-013만 만료 오류로 판단한다', () => {
    const create = (status: number, code: string) =>
      new ApiError(
        {
          success: false,
          code,
          message: '',
          data: null,
          timestamp: '',
          path: '',
        },
        status,
      )

    expect(checkIsRebookExpiredError(create(410, 'RESERVATION-013'))).toBe(true)
    expect(checkIsRebookExpiredError(create(404, 'RESERVATION-002'))).toBe(
      false,
    )
  })
})
