import { showToast } from '@hashi/hds-ui'
import { act, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { pointQueryKeys } from '@/features/point/queries/pointQueryKeys'
import { myReservationsQueryKeys } from '@/features/reservation'
import { createReservation } from '@/pages/reservationRequest/api/createReservation'
import { rebookReservation } from '@/pages/reservationRequest/api/rebookReservation'
import { ApiError } from '@/shared/api/apiError'
import { useCreateReservationMutation } from '@/pages/reservationRequest/hooks/useCreateReservationMutation'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'
import { createQueryClient } from '@/shared/lib/queryClient'
import { captureError } from '@/shared/lib/sentry'

vi.mock('@hashi/hds-ui', async () => ({
  ...(await vi.importActual<typeof import('@hashi/hds-ui')>('@hashi/hds-ui')),
  showToast: vi.fn(),
}))
vi.mock('@/shared/lib/sentry', () => ({ captureError: vi.fn() }))

vi.mock('@/pages/reservationRequest/api/createReservation', () => ({
  createReservation: vi.fn(),
}))

vi.mock('@/pages/reservationRequest/api/rebookReservation', () => ({
  rebookReservation: vi.fn(),
}))

const mockedRebookReservation = vi.mocked(rebookReservation)
const mockedCreateReservation = vi.mocked(createReservation)

const createReservationParams = {
  draft: {
    source: 'restaurant' as const,
    restaurantId: '10',
    restaurantName: '하시 스시',
    restaurantAddress: '도쿄도 주오구 긴자 1-1',
    restaurantImageUrl: 'https://example.com/restaurant.webp',
    reservationFee: 4_000,
    guestName: '김하시',
    guests: { adult: 2, teen: 0, child: 0 },
    date: '2026-08-01',
    time: '19:00',
    requestNote: '',
  },
  usedPoint: 1_000,
}

const createWrapper = (queryClient: QueryClient) => {
  const Wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )

  return Wrapper
}

describe('useCreateReservationMutation', () => {
  afterEach(() => clearAuthSession())
  beforeEach(() => {
    vi.clearAllMocks()
    mockedCreateReservation.mockReset()
  })

  it.each([false, true])(
    'blocks a review submission before the API call (rebook: %s)',
    async (rebook) => {
      startAuthenticatedSession('review-access', 42, true)
      const { result } = renderHook(() => useCreateReservationMutation(), {
        wrapper: createWrapper(createQueryClient()),
      })
      const params = {
        ...createReservationParams,
        draft: {
          ...createReservationParams.draft,
          ...(rebook && { rebook: { reservationId: '10', rejectedTimes: [] } }),
        },
      }
      await act(async () => {
        await expect(result.current.mutateAsync(params)).rejects.toThrow(
          '이 심사 계정은 조회만 가능합니다.',
        )
      })
      expect(mockedCreateReservation).not.toHaveBeenCalled()
      expect(mockedRebookReservation).not.toHaveBeenCalled()
      expect(showToast).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          children: '이 심사 계정은 조회만 가능합니다.',
        }),
      )
      expect(captureError).not.toHaveBeenCalled()
    },
  )

  it('invalidates the point balance after a reservation is created', async () => {
    const queryClient = new QueryClient()
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
    mockedCreateReservation.mockResolvedValue({ reservationId: 31 })
    const { result } = renderHook(() => useCreateReservationMutation(), {
      wrapper: createWrapper(queryClient),
    })

    await act(async () => {
      await result.current.mutateAsync(createReservationParams)
    })

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: pointQueryKeys.myBalance(),
    })
  })

  it('invalidates my reservation lists after a reservation is created', async () => {
    const queryClient = new QueryClient()
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
    mockedCreateReservation.mockResolvedValue({ reservationId: 31 })
    const { result } = renderHook(() => useCreateReservationMutation(), {
      wrapper: createWrapper(queryClient),
    })

    await act(async () => {
      await result.current.mutateAsync(createReservationParams)
    })

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: myReservationsQueryKeys.all,
    })
  })

  it('keeps the point balance cache when reservation creation fails', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    })
    const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries')
    mockedCreateReservation.mockRejectedValue(new Error('request failed'))
    const { result } = renderHook(() => useCreateReservationMutation(), {
      wrapper: createWrapper(queryClient),
    })

    await act(async () => {
      await expect(
        result.current.mutateAsync(createReservationParams),
      ).rejects.toThrow('request failed')
    })

    expect(invalidateQueries).not.toHaveBeenCalled()
  })
  it.each(['request failed', '예약 생성 응답에 예약 ID가 없습니다.'])(
    'shows the reservation error once and records %s',
    async (message) => {
      const queryClient = createQueryClient()
      const error = new Error(message)
      mockedCreateReservation.mockRejectedValue(error)
      const { result } = renderHook(() => useCreateReservationMutation(), {
        wrapper: createWrapper(queryClient),
      })
      await act(async () => {
        await expect(
          result.current.mutateAsync(createReservationParams),
        ).rejects.toThrow(message)
      })
      expect(showToast).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          children: '예약 진행 중 문제가 발생했어요. 잠시후 다시 시도해주세요',
        }),
      )
      expect(captureError).toHaveBeenCalledExactlyOnceWith(error)
    },
  )

  describe('rebook draft', () => {
    const rebookParams = {
      ...createReservationParams,
      draft: {
        ...createReservationParams.draft,
        rebook: { reservationId: '31', rejectedTimes: [] },
      },
    }

    it('uses rebookReservation only when the draft has a rebook context', async () => {
      mockedRebookReservation.mockResolvedValue({ reservationId: 32 })
      mockedCreateReservation.mockResolvedValue({ reservationId: 31 })
      const { result } = renderHook(() => useCreateReservationMutation(), {
        wrapper: createWrapper(new QueryClient()),
      })

      await act(async () => {
        await result.current.mutateAsync(rebookParams)
        await result.current.mutateAsync(createReservationParams)
      })

      expect(mockedRebookReservation).toHaveBeenCalledExactlyOnceWith({
        draft: rebookParams.draft,
        usedPoint: 1_000,
      })
      expect(mockedCreateReservation).toHaveBeenCalledExactlyOnceWith({
        draft: createReservationParams.draft,
        usedPoint: 1_000,
      })
    })

    it.each([
      ['RESERVATION-012', 409, '이미 다른 내용으로 다시 요청한 예약입니다'],
      ['RESERVATION-013', 410, '다시 요청할 수 있는 시간이 지났습니다'],
      [
        'RESERVATION-014',
        400,
        '예약이 어려웠던 날짜와 시간은 다시 요청할 수 없습니다',
      ],
    ])('shows the catalog message for %s', async (code, status, message) => {
      mockedRebookReservation.mockRejectedValue(
        new ApiError(
          {
            success: false,
            code,
            message: 'server',
            data: null,
            timestamp: '',
            path: '',
          },
          status,
        ),
      )
      const { result } = renderHook(() => useCreateReservationMutation(), {
        wrapper: createWrapper(createQueryClient()),
      })

      await act(async () => {
        await expect(result.current.mutateAsync(rebookParams)).rejects.toThrow()
      })

      expect(showToast).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ children: message, icon: expect.anything() }),
      )
    })
  })
})
