import '@testing-library/jest-dom/vitest'

import { QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/app/router/path'
import { cancelReservation } from '@/features/reservation/api/cancelReservation'
import { getMyReservations } from '@/features/reservation/api/getMyReservations'
import { getReservationDetail } from '@/features/reservation/api/getReservationDetail'
import { ReservationDetailPage } from '@/pages/reservationDetail/ReservationDetailPage'
import * as reservationDetailViewModel from '@/pages/reservationDetail/utils/createReservationDetailViewModel'
import { reservationDetailQueryKey } from '@/features/reservation/queries/useReservationDetailQuery'
import { ApiError } from '@/shared/api/apiError'
import type { ErrorResponse } from '@/shared/api/types'
import { createQueryClient } from '@/shared/lib/queryClient'

const {
  mockLocationState,
  mockNavigate,
  mockReservationParams,
  mockShowToast,
} = vi.hoisted(() => ({
  mockLocationState: {
    current: null as unknown,
  },
  mockNavigate: vi.fn(),
  mockReservationParams: { reservationId: '12', suffix: '' },
  mockShowToast: vi.fn(),
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useLocation: () => ({
      hash: '',
      pathname: `/reservations/${mockReservationParams.reservationId}${mockReservationParams.suffix}`,
      search: '',
      state: mockLocationState.current,
    }),
    useNavigate: () => mockNavigate,
    useParams: () => mockReservationParams,
  }
})

vi.mock('@/features/reservation/api/getReservationDetail', () => ({
  getReservationDetail: vi.fn(),
}))

vi.mock('@/features/reservation/api/cancelReservation', () => ({
  cancelReservation: vi.fn(),
}))

vi.mock('@/features/reservation/api/getMyReservations', () => ({
  getMyReservations: vi.fn(),
}))

vi.mock('@hashi/hds-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@hashi/hds-ui')>()

  return {
    ...actual,
    showToast: mockShowToast,
  }
})

const mockedGetReservationDetail = vi.mocked(getReservationDetail)
const mockedCancelReservation = vi.mocked(cancelReservation)
const mockedGetMyReservations = vi.mocked(getMyReservations)

const reservationDetailFixture = {
  reservationId: 12,
  reservationType: 'STANDARD',
  reserverName: '이하시',
  reservationStatus: 'CONTACTING',
  restaurantId: 34,
  restaurantName: '스시 하시 긴자점',
  restaurantNameJa: '寿司ハシ 銀座店',
  restaurantAddress: '도쿄도 주오구 긴자 1-1-1',
  restaurantImageUrl: 'https://example.com/sushi.jpg',
  reservedAt: '2026-07-20T18:30:00',
  adultCount: 2,
  teenCount: 1,
  childCount: 0,
  requestNote: '창가 자리로 부탁드립니다.',
  receivedAt: '2026-07-12T13:44:00',
  confirmExpectedAt: '2026-07-14T13:44:00',
  amount: 3500,
} as const

const notFoundResponse: ErrorResponse = {
  success: false,
  code: 'RESERVATION-001',
  message: '예약을 찾을 수 없습니다',
  data: null,
  timestamp: '2026-07-13T00:00:00.000Z',
  path: '/api/v1/reservations/12',
}

const alreadyCanceledResponse: ErrorResponse = {
  success: false,
  code: 'RESERVATION-004',
  message: '이미 취소된 예약입니다',
  data: null,
  timestamp: '2026-07-13T00:00:00.000Z',
  path: '/api/v1/reservations/12/cancel',
}

const renderReservationDetailPage = () => {
  const queryClient = createQueryClient()

  const renderResult = render(
    <QueryClientProvider client={queryClient}>
      <ReservationDetailPage />
    </QueryClientProvider>,
  )

  return { queryClient, ...renderResult }
}

describe('ReservationDetailPage', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    mockLocationState.current = null
    mockNavigate.mockClear()
    mockShowToast.mockClear()
  })

  beforeEach(() => {
    mockReservationParams.reservationId = '12'
    mockReservationParams.suffix = ''
    mockedGetReservationDetail.mockResolvedValue(reservationDetailFixture)
    mockedCancelReservation.mockResolvedValue({
      message: '예약 취소 요청이 완료되었습니다',
      reservation: {
        ...reservationDetailFixture,
        reservationStatus: 'CANCELED',
      },
    })
    mockedGetMyReservations.mockResolvedValue({
      reservations: [
        {
          ...reservationDetailFixture,
          reservationStatus: 'CANCELED',
        },
      ],
      hasNext: false,
      totalCount: 1,
    })
  })

  it('renders not found page without requesting API when reservation id is invalid', async () => {
    mockReservationParams.reservationId = 'invalid-id'

    renderReservationDetailPage()

    expect(
      await screen.findByRole('heading', { name: '404 페이지' }),
    ).toBeInTheDocument()
    expect(mockedGetReservationDetail).not.toHaveBeenCalled()
  })

  it('renders not found page when reservation detail API responds with 404', async () => {
    mockedGetReservationDetail.mockRejectedValue(
      new ApiError(notFoundResponse, 404),
    )

    renderReservationDetailPage()

    expect(
      await screen.findByRole('heading', { name: '404 페이지' }),
    ).toBeInTheDocument()
  })

  it('shows the actual reservation in the terminal failure result and wires its actions', async () => {
    const createViewModel = vi.spyOn(
      reservationDetailViewModel,
      'createReservationDetailViewModel',
    )
    mockReservationParams.suffix = '/failure'
    mockLocationState.current = {
      fromNotifications: true,
    }
    mockedGetReservationDetail.mockResolvedValue({
      ...reservationDetailFixture,
      reservationStatus: 'FAILED',
      restaurantArea: '도쿄',
      restaurantFoodCategory: '스시',
    })
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderReservationDetailPage()

    expect(
      await screen.findByRole('heading', {
        name: '이번 예약은 진행이 어려워요',
      }),
    ).toBeVisible()
    expect(mockedGetReservationDetail).toHaveBeenCalledWith(12)
    expect(createViewModel).not.toHaveBeenCalled()
    expect(screen.getByText('스시 하시 긴자점')).toBeVisible()
    expect(screen.getByText('도쿄 · 스시')).toBeVisible()
    expect(
      screen.getByText('7.20(월)·18:30·어른 2명, 청소년 1명'),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: '예약 취소하기' }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '문의하기' }))
    expect(open).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: '다른 식당 찾아보기' }))
    expect(mockNavigate).toHaveBeenCalledWith(ROUTES.home)
    fireEvent.click(screen.getByRole('button', { name: '이전 페이지로 이동' }))
    expect(mockNavigate).toHaveBeenLastCalledWith(-1)
  })

  it('does not turn a generic failed reservation into the terminal result', async () => {
    const createViewModel = vi.spyOn(
      reservationDetailViewModel,
      'createReservationDetailViewModel',
    )
    mockedGetReservationDetail.mockResolvedValue({
      ...reservationDetailFixture,
      reservationStatus: 'FAILED',
    })
    renderReservationDetailPage()

    expect(await screen.findByText('예약 접수 정보')).toBeVisible()
    expect(createViewModel).toHaveBeenCalled()
    expect(
      screen.queryByRole('heading', { name: '이번 예약은 진행이 어려워요' }),
    ).not.toBeInTheDocument()
  })

  it.each(['CANCELED', 'CONFIRMED'] as const)(
    'does not show a failure result for a %s reservation',
    async (reservationStatus) => {
      mockReservationParams.suffix = '/failure'
      mockedGetReservationDetail.mockResolvedValue({
        ...reservationDetailFixture,
        reservationStatus,
      })
      renderReservationDetailPage()

      expect(
        await screen.findByRole('heading', { name: '404 페이지' }),
      ).toBeVisible()
    },
  )

  it('renders not found page when reservation detail API denies access', async () => {
    mockedGetReservationDetail.mockRejectedValue(
      new ApiError(notFoundResponse, 403),
    )

    renderReservationDetailPage()

    expect(
      await screen.findByRole('heading', { name: '404 페이지' }),
    ).toBeInTheDocument()
  })

  it('renders not found page when reservation status is canceled', async () => {
    mockedGetReservationDetail.mockResolvedValue({
      ...reservationDetailFixture,
      reservationStatus: 'CANCELED',
    })

    renderReservationDetailPage()

    expect(
      await screen.findByRole('heading', { name: '404 페이지' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('스시 하시 긴자점')).not.toBeInTheDocument()
  })

  it('explains payment before confirmation in the reservation notices', async () => {
    renderReservationDetailPage()

    const notice = await screen.findByText(
      '예약이 가능한 경우 앱 알림으로 입금 계좌와 기한을 안내해 드립니다.',
    )
    const confirmation = notice.nextElementSibling
    expect(confirmation).toHaveTextContent(
      '안내된 계좌로 대행 수수료를 입금해 주세요. 입금 확인 후 예약이 확정됩니다.',
    )
    expect(confirmation?.nextElementSibling).toHaveTextContent(
      '기한 내 입금하지 않으면 입금 내역 확인 후 예약이 취소될 수 있습니다.',
    )
  })

  it('shows only the contact action for a visited reservation', async () => {
    mockedGetReservationDetail.mockResolvedValue({
      ...reservationDetailFixture,
      reservationStatus: 'VISITED',
    })

    renderReservationDetailPage()

    expect(await screen.findByText('스시 하시 긴자점')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '문의하기' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '예약 취소하기' }),
    ).not.toBeInTheDocument()
  })

  it.each(['CONTACTING', 'AWAITING_PAYMENT'] as const)(
    'cancels a %s reservation and moves to the canceled reservation list',
    async (reservationStatus) => {
      mockedGetReservationDetail.mockResolvedValue({
        ...reservationDetailFixture,
        reservationStatus,
      })
      const { queryClient } = renderReservationDetailPage()

      expect(
        await screen.findByText(
          reservationStatus === 'AWAITING_PAYMENT'
            ? '입금 대기 중'
            : '식당 컨택 중',
        ),
      ).toBeVisible()
      if (reservationStatus === 'AWAITING_PAYMENT') {
        expect(screen.queryByText('식당 컨택 중')).not.toBeInTheDocument()
        expect(
          screen.getByText('입금 확인 후 예약 결과를 알려드릴게요'),
        ).toBeVisible()
      }

      fireEvent.click(
        await screen.findByRole('button', { name: '예약 취소하기' }),
      )

      const dialog = screen.getByRole('alertdialog')
      fireEvent.click(
        within(dialog).getByRole('button', { name: '예약 취소하기' }),
      )

      await waitFor(() => {
        expect(mockedCancelReservation.mock.calls.map(([id]) => id)).toEqual([
          12,
        ])
        expect(mockShowToast).toHaveBeenCalledTimes(1)
        expect(mockShowToast).toHaveBeenCalledWith({
          children: '예약 취소 요청이 완료되었습니다',
        })
        expect(mockNavigate).toHaveBeenCalledWith(
          `${ROUTES.myReservations}?status=CANCELED`,
        )
        expect(queryClient.getQueryData(reservationDetailQueryKey(12))).toEqual(
          {
            ...reservationDetailFixture,
            reservationStatus: 'CANCELED',
          },
        )
      })
    },
  )

  it('shows an error toast and stays on the page when reservation cancellation fails', async () => {
    mockedCancelReservation.mockRejectedValue(
      new ApiError(alreadyCanceledResponse, 409),
    )

    renderReservationDetailPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '예약 취소하기' }),
    )

    const dialog = screen.getByRole('alertdialog')
    fireEvent.click(
      within(dialog).getByRole('button', { name: '예약 취소하기' }),
    )

    await waitFor(() => {
      expect(mockShowToast).toHaveBeenCalledWith({
        children: '이미 취소된 예약입니다',
      })
    })
    expect(mockNavigate).not.toHaveBeenCalledWith(
      `${ROUTES.myReservations}?status=CANCELED`,
    )
  })

  it('disables the confirm cancel button while reservation cancellation is pending', async () => {
    let resolveCancelReservation: (
      value: Awaited<ReturnType<typeof cancelReservation>>,
    ) => void = () => {}

    mockedCancelReservation.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCancelReservation = resolve
        }),
    )

    renderReservationDetailPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '예약 취소하기' }),
    )

    const dialog = screen.getByRole('alertdialog')
    const confirmCancelButton = within(dialog).getByRole('button', {
      name: '예약 취소하기',
    })
    const closeButton = within(dialog).getByRole('button', { name: '닫기' })

    fireEvent.click(confirmCancelButton)

    await waitFor(() => {
      expect(confirmCancelButton).toBeDisabled()
      expect(closeButton).toBeDisabled()
    })

    fireEvent.click(confirmCancelButton)
    fireEvent.click(closeButton)
    expect(mockedCancelReservation).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    resolveCancelReservation({
      message: '예약 취소 요청이 완료되었습니다',
      reservation: {
        ...reservationDetailFixture,
        reservationStatus: 'CANCELED',
      },
    })

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        `${ROUTES.myReservations}?status=CANCELED`,
      )
    })
  })

  it('returns to the in-progress list when opened directly', async () => {
    renderReservationDetailPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '이전 페이지로 이동' }),
    )

    expect(mockNavigate).toHaveBeenCalledWith(ROUTES.myReservations, {
      replace: true,
    })
  })

  it('returns to the reservation list tab used to open detail', async () => {
    mockLocationState.current = { fromReservationList: true }

    renderReservationDetailPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '이전 페이지로 이동' }),
    )

    expect(mockNavigate).toHaveBeenCalledWith(-1)
  })

  it('returns to notifications when opened from a notification', async () => {
    mockLocationState.current = { fromNotifications: true }
    renderReservationDetailPage()
    fireEvent.click(
      await screen.findByRole('button', { name: '이전 페이지로 이동' }),
    )
    expect(mockNavigate).toHaveBeenCalledWith(-1)
  })

  it('returns to the in-progress reservation list after a reservation request', async () => {
    mockLocationState.current = { fromReservationRequest: true }

    renderReservationDetailPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '이전 페이지로 이동' }),
    )

    expect(mockNavigate).toHaveBeenCalledWith(ROUTES.myReservations, {
      replace: true,
    })
    expect(mockNavigate).not.toHaveBeenCalledWith(-1)
  })
})
