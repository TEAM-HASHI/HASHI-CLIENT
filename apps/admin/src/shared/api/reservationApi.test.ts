import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reservationApi } from '@/shared/api/reservationApi'
import { request } from '@/shared/api/request'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))

describe('admin reservation contracts', () => {
  beforeEach(() => vi.clearAllMocks())

  it('uses the payment status filter and transition payload', async () => {
    await reservationApi.listReservations({
      status: 'AWAITING_PAYMENT',
      page: 0,
      size: 20,
    })
    await reservationApi.updateReservationStatus(91, {
      status: 'AWAITING_PAYMENT',
    })
    expect(request).toHaveBeenNthCalledWith(1, '/api/v1/admin/reservations', {
      method: 'get',
      searchParams: new URLSearchParams(
        'status=AWAITING_PAYMENT&page=0&size=20',
      ),
    })
    expect(request).toHaveBeenNthCalledWith(
      2,
      '/api/v1/admin/reservations/91/status',
      {
        method: 'post',
        json: { status: 'AWAITING_PAYMENT' },
      },
    )
  })

  it('uses separate alternatives and refund operations without automatic retry', async () => {
    await reservationApi.getAlternatives(91)
    await reservationApi.saveAlternatives(91, [])
    await reservationApi.completeRefund(91, 4000)
    expect(request).toHaveBeenNthCalledWith(
      1,
      '/api/v1/admin/reservations/91/alternatives',
      { method: 'get' },
    )
    expect(request).toHaveBeenNthCalledWith(
      2,
      '/api/v1/admin/reservations/91/alternatives',
      {
        method: 'put',
        json: { restaurantIds: [] },
        retry: 0,
      },
    )
    expect(request).toHaveBeenNthCalledWith(
      3,
      '/api/v1/admin/reservations/91/refund',
      {
        method: 'post',
        json: { refundedAmount: 4000 },
        retry: 0,
      },
    )
  })
})
