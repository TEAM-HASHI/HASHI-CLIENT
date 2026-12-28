import { beforeEach, describe, expect, it, vi } from 'vitest'

import { request } from '@/shared/api'

import { rebookReservation } from '@/pages/reservationRequest/api/rebookReservation'

vi.mock('@/shared/api', () => ({ request: vi.fn() }))

const mockedRequest = vi.mocked(request)
const draft = {
  source: 'restaurant' as const,
  restaurantId: '10',
  restaurantName: '하시 스시',
  restaurantAddress: '도쿄도 주오구 긴자 1-1',
  restaurantImageUrl: null,
  reservationFee: 4_000,
  guestName: '김하시',
  guests: { adult: 2, teen: 1, child: 0 },
  date: '2030-08-01',
  time: '18:30',
  requestNote: '창가 자리 부탁드립니다',
  rebook: {
    reservationId: '31',
    rejectedTimes: ['2030-08-01T18:00:00'],
    rebookToken: 'token-1',
  },
}

describe('rebookReservation', () => {
  beforeEach(() => {
    mockedRequest.mockReset()
    mockedRequest.mockResolvedValue({ reservationId: 32 })
  })

  it('posts the full request to the failed reservation rebook path', async () => {
    await expect(
      rebookReservation({ draft, usedPoint: 1_000 }),
    ).resolves.toEqual({ reservationId: 32 })

    expect(mockedRequest).toHaveBeenCalledExactlyOnceWith(
      '/api/v1/reservations/31/rebook',
      {
        json: {
          reservedAt: '2030-08-01T18:30:00',
          usedPoint: 1_000,
          amount: 3_000,
          reserverName: '김하시',
          adultCount: 2,
          teenCount: 1,
          childCount: 0,
          requestNote: '창가 자리 부탁드립니다',
          rebookToken: 'token-1',
        },
        method: 'post',
      },
    )
  })

  it('omits an empty note and a missing token', async () => {
    await rebookReservation({
      draft: {
        ...draft,
        requestNote: '  ',
        rebook: { reservationId: '31', rejectedTimes: [] },
      },
      usedPoint: 0,
    })

    const body = mockedRequest.mock.calls[0]?.[1]?.json as object

    expect(body).not.toHaveProperty('requestNote')
    expect(body).not.toHaveProperty('rebookToken')
    expect(body).toMatchObject({ usedPoint: 0, amount: 4_000 })
  })

  it('throws when the response has no reservation id', async () => {
    mockedRequest.mockResolvedValue(null)

    await expect(rebookReservation({ draft, usedPoint: 0 })).rejects.toThrow(
      '예약 생성 응답에 예약 ID가 없습니다.',
    )
  })
})
