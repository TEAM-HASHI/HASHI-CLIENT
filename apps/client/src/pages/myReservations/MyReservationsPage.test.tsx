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
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/app/router/path'
import { cancelReservation } from '@/features/reservation/api/cancelReservation'
import { myReservationsQueryKeys } from '@/features/reservation/queries/myReservationsQueryKeys'
import { getVisitedReservations } from '@/features/review/api/getVisitedReservations'
import { useMyProfileSummaryQuery } from '@/features/user'
import { getMyReservations } from '@/features/reservation/api/getMyReservations'
import { MyReservationsPage } from '@/pages/myReservations/MyReservationsPage'
import { createQueryClient } from '@/shared/lib/queryClient'
import { mockIntersectionObserver } from '@/test/mockIntersectionObserver'

const { mockShowToast } = vi.hoisted(() => ({
  mockShowToast: vi.fn(),
}))

vi.mock('@/features/reservation/api/getMyReservations', () => ({
  getMyReservations: vi.fn(),
}))

vi.mock('@/features/reservation/api/cancelReservation', () => ({
  cancelReservation: vi.fn(),
}))

vi.mock('@/features/review/api/getVisitedReservations', () => ({
  getVisitedReservations: vi.fn(),
}))

vi.mock('@/features/user', () => ({
  useMyProfileSummaryQuery: vi.fn(),
}))

vi.mock('@hashi/hds-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@hashi/hds-ui')>()

  return {
    ...actual,
    showToast: mockShowToast,
  }
})

const mockedGetMyReservations = vi.mocked(getMyReservations)
const mockedGetVisitedReservations = vi.mocked(getVisitedReservations)
const mockedCancelReservation = vi.mocked(cancelReservation)
const mockedUseMyProfileSummaryQuery = vi.mocked(useMyProfileSummaryQuery)

const LocationPath = () => {
  const location = useLocation()

  return <div data-testid="location-path">{location.pathname}</div>
}

const ReservationDetailBack = () => {
  const navigate = useNavigate()

  return (
    <button onClick={() => navigate(-1)} type="button">
      뒤로
    </button>
  )
}

let nextEntryKey = 0

const renderMyReservationsPage = (
  initialEntry: string = ROUTES.myReservations,
  queryClient = createQueryClient(),
) => {
  const { pathname, search, hash } = new URL(
    initialEntry,
    window.location.origin,
  )
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={[
          { pathname, search, hash, key: `reservations-${++nextEntryKey}` },
        ]}
      >
        <Routes>
          <Route
            element={
              <>
                <MyReservationsPage />
                <LocationPath />
                <ListHistoryControls />
              </>
            }
            path={ROUTES.myReservations}
          />
          <Route
            element={
              <>
                <ReservationDetailBack />
                <LocationPath />
              </>
            }
            path={ROUTES.reservationDetail}
          />
          <Route
            element={<ReservationDetailBack />}
            path={ROUTES.reviewDetail}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const ListHistoryControls = () => {
  const navigate = useNavigate()
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>
        이전 필터로
      </button>
      <button type="button" onClick={() => navigate(1)}>
        앞으로
      </button>
    </>
  )
}

describe('MyReservationsPage', () => {
  beforeEach(() => {
    mockedUseMyProfileSummaryQuery.mockReturnValue({
      data: {
        nickname: '권혁준',
        profileImageUrl: 'https://example.com/profile.png',
      },
      error: null,
    } as ReturnType<typeof useMyProfileSummaryQuery>)
    mockedCancelReservation.mockResolvedValue({
      message: '예약 취소 요청이 완료되었습니다',
      reservation: {
        reservationId: 21,
        restaurantId: 34,
        restaurantName: '스시 하시',
        reservedAt: '2026-07-20T18:30:00',
        adultCount: 2,
        reservationStatus: 'CANCELED',
      },
    })
    mockedGetMyReservations.mockResolvedValue({
      reservations: [
        {
          reservationId: 12,
          restaurantId: 34,
          restaurantName: '스시 하시',
          reservedAt: '2026-07-20T18:30:00',
          adultCount: 2,
          reservationStatus: 'REQUESTED',
          confirmDDay: 3,
        },
      ],
      hasNext: false,
      totalCount: 7,
    })
    mockedGetVisitedReservations.mockResolvedValue({
      content: [
        {
          reservationId: 31,
          restaurantId: 41,
          restaurantName: '방문한 스시',
          restaurantThumbnailUrl: 'https://example.com/visited.png',
          visitedAt: '2026-07-10T18:30:00',
          adultCount: 2,
          reviewStatus: 'REVIEWED',
          reviewId: 51,
          rating: 4,
          earnedPoint: 300,
        },
      ],
      hasNext: false,
      totalCount: 7,
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    mockShowToast.mockClear()
  })

  it('shows payment guidance on the card but opens regular reservation detail', async () => {
    mockedGetMyReservations.mockResolvedValue({
      reservations: [
        {
          reservationId: 12,
          restaurantName: '스시 하시',
          reservedAt: '2026-07-20T18:30:00',
          reservationStatus: 'AWAITING_PAYMENT',
        },
      ],
      hasNext: false,
      totalCount: 1,
    })
    renderMyReservationsPage()

    const card = await screen.findByRole('article')
    expect(within(card).getByText('스시 하시')).toBeVisible()
    expect(
      within(card).getByText('수수료를 입금하면 예약이 확정돼요.'),
    ).toBeVisible()
    expect(
      within(card)
        .getAllByRole('listitem')
        .map((step) => step.textContent),
    ).toEqual(['예약 접수', '입금 대기', '예약 확정'])
    expect(
      within(card).queryByText(/안에 예약이 확정될 예정/),
    ).not.toBeInTheDocument()
    fireEvent.click(within(card).getByRole('button', { name: '상세보기' }))

    expect(screen.getByTestId('location-path')).toHaveTextContent(
      /^\/reservations\/12$/,
    )
  })

  it.each([-2, 0, 3])(
    'uses the delayed message only for a negative confirmation D-day (%s)',
    async (confirmDDay) => {
      mockedGetMyReservations.mockResolvedValue({
        reservations: [
          {
            reservationId: 12,
            restaurantName: '스시 하시',
            reservationStatus: 'CONTACTING',
            confirmDDay,
          },
        ],
        hasNext: false,
        totalCount: 1,
      })
      renderMyReservationsPage()

      const card = within(await screen.findByRole('article'))
      const delayed = '예약 확인이 지연되고 있어요'
      if (confirmDDay < 0) {
        expect(card.getByText(delayed)).toBeVisible()
        expect(
          card.queryByText(/안에 예약이 확정될 예정/),
        ).not.toBeInTheDocument()
      } else {
        expect(card.getByText(`${confirmDDay}일`)).toBeVisible()
        expect(card.queryByText(delayed)).not.toBeInTheDocument()
      }
    },
  )

  it('shows both failed and canceled reservations with distinct status labels', async () => {
    mockedGetMyReservations.mockResolvedValue({
      reservations: [
        {
          reservationId: 12,
          restaurantName: '스시 하시',
          reservationStatus: 'FAILED',
        },
        {
          reservationId: 13,
          restaurantName: '라멘 하시',
          reservationStatus: 'CANCELED',
        },
      ],
      hasNext: false,
      totalCount: 2,
    })
    renderMyReservationsPage(`${ROUTES.myReservations}?status=CANCELED`)

    const [failed, canceled] = await screen.findAllByRole('article')
    expect(within(failed).getByText('스시 하시')).toBeVisible()
    expect(within(failed).getByText('예약 실패')).toBeVisible()
    expect(within(canceled).getByText('라멘 하시')).toBeVisible()
    expect(within(canceled).getByText('예약 취소')).toBeVisible()
    expect(mockedGetMyReservations).toHaveBeenLastCalledWith({
      cursor: null,
      size: 10,
      status: 'CANCELED',
    })
  })

  it('resets the list scroll position when the reservation status changes', async () => {
    renderMyReservationsPage()

    await screen.findByText('스시 하시')
    const list = screen.getByRole('region', { name: '예약 목록' })
    list.scrollTop = 240

    fireEvent.click(screen.getByRole('button', { name: '방문 예정' }))

    expect(list.scrollTop).toBe(0)
  })

  it('restores the latest visited list offset after a review and a separate chip navigation', async () => {
    const queryClient = createQueryClient()
    renderMyReservationsPage(
      `${ROUTES.myReservations}?status=VISITED`,
      queryClient,
    )
    const getList = () => screen.getByRole('region', { name: '예약 목록' })
    await screen.findByText('방문한 스시')
    getList().scrollTop = 280
    fireEvent.click(screen.getByRole('button', { name: /리뷰 작성 완료!/ }))
    queryClient.clear()
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }))
    expect(await screen.findByText('방문한 스시')).toBeVisible()
    expect(getList().scrollTop).toBe(280)

    getList().scrollTop = 530
    fireEvent.scroll(getList())
    fireEvent.click(screen.getByRole('button', { name: '진행 중' }))
    await screen.findByText('스시 하시')
    expect(getList().scrollTop).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: '이전 필터로' }))
    expect(await screen.findByText('방문한 스시')).toBeVisible()
    expect(getList().scrollTop).toBe(530)
  })

  it.each([
    ['UPCOMING', false],
    ['UPCOMING', true],
    ['IN_PROGRESS', true],
  ] as const)(
    'restores %s pages and list position after detail (cache cleared: %s)',
    async (status, clearCache) => {
      const { triggerIntersect } = mockIntersectionObserver()
      const queryClient = createQueryClient()
      const reservationStatus =
        status === 'UPCOMING' ? 'CONFIRMED' : 'REQUESTED'

      mockedGetMyReservations.mockImplementation(async ({ cursor }) =>
        cursor === null
          ? {
              reservations: [
                {
                  reservationId: 21,
                  restaurantId: 34,
                  restaurantName: '스시 하시',
                  reservedAt: '2026-07-20T18:30:00',
                  adultCount: 2,
                  reservationStatus,
                },
              ],
              nextCursor: 20,
              hasNext: true,
              totalCount: 2,
            }
          : {
              reservations: [
                {
                  reservationId: 22,
                  restaurantId: 35,
                  restaurantName: '라멘 하시',
                  reservedAt: '2026-07-21T12:00:00',
                  adultCount: 1,
                  reservationStatus,
                },
              ],
              hasNext: false,
              totalCount: 2,
            },
      )

      renderMyReservationsPage(
        `${ROUTES.myReservations}?status=${status}`,
        queryClient,
      )

      await screen.findByText('스시 하시')
      triggerIntersect()
      await screen.findByText('라멘 하시')

      const list = screen.getByRole('region', { name: '예약 목록' })
      list.scrollTop = 280
      fireEvent.click(
        status === 'UPCOMING'
          ? screen.getByRole('button', { name: /스시 하시/ })
          : screen.getAllByRole('button', { name: '상세보기' })[0],
      )
      if (clearCache) {
        queryClient.removeQueries({
          queryKey: myReservationsQueryKeys.infiniteList(status),
        })
      }
      fireEvent.click(screen.getByRole('button', { name: '뒤로' }))

      expect(await screen.findByText('라멘 하시')).toBeInTheDocument()
      expect(
        screen.getByRole('button', {
          name: status === 'UPCOMING' ? '방문 예정' : '진행 중',
        }),
      ).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('region', { name: '예약 목록' }).scrollTop).toBe(
        280,
      )

      if (status === 'UPCOMING' && clearCache) {
        const returnedList = screen.getByRole('region', { name: '예약 목록' })
        returnedList.scrollTop = 620
        fireEvent.scroll(returnedList)
        fireEvent.click(screen.getByRole('button', { name: '앞으로' }))
        queryClient.removeQueries({
          queryKey: myReservationsQueryKeys.infiniteList(status),
        })
        fireEvent.click(screen.getByRole('button', { name: '뒤로' }))

        expect(await screen.findByText('라멘 하시')).toBeVisible()
        expect(
          screen.getByRole('region', { name: '예약 목록' }).scrollTop,
        ).toBe(620)

        fireEvent.click(screen.getByRole('button', { name: '앞으로' }))
        const queryKey = myReservationsQueryKeys.infiniteList(status)
        const cached = queryClient.getQueryData<{
          pages: Awaited<ReturnType<typeof getMyReservations>>[]
          pageParams: (number | null)[]
        }>(queryKey)!
        queryClient.setQueryData(queryKey, {
          pages: cached.pages.slice(0, 1),
          pageParams: cached.pageParams.slice(0, 1),
        })
        mockedGetMyReservations.mockClear()
        fireEvent.click(screen.getByRole('button', { name: '뒤로' }))

        expect(
          screen.getByRole('region', { name: '예약 목록' }).scrollTop,
        ).toBe(0)
        expect(await screen.findByText('라멘 하시')).toBeVisible()
        expect(
          screen.getByRole('region', { name: '예약 목록' }).scrollTop,
        ).toBe(620)
        expect(
          mockedGetMyReservations.mock.calls.filter(
            ([params]) => params.cursor === 20,
          ),
        ).toHaveLength(1)
      }
    },
  )

  it('loads the next reservation page when the bottom sentinel intersects', async () => {
    const { triggerIntersect } = mockIntersectionObserver()

    mockedGetMyReservations
      .mockResolvedValueOnce({
        reservations: [
          {
            reservationId: 12,
            restaurantId: 34,
            restaurantName: '스시 하시',
            reservedAt: '2026-07-20T18:30:00',
            adultCount: 2,
            reservationStatus: 'REQUESTED',
            confirmDDay: 3,
          },
        ],
        nextCursor: 20,
        hasNext: true,
        totalCount: 2,
      })
      .mockResolvedValueOnce({
        reservations: [
          {
            reservationId: 13,
            restaurantId: 35,
            restaurantName: '라멘 하시',
            reservedAt: '2026-07-21T12:00:00',
            adultCount: 1,
            reservationStatus: 'CONTACTING',
            confirmDDay: 2,
          },
        ],
        hasNext: false,
        totalCount: 2,
      })

    renderMyReservationsPage()

    expect(await screen.findByText('스시 하시')).toBeInTheDocument()

    triggerIntersect()

    expect(await screen.findByText('라멘 하시')).toBeInTheDocument()
    await waitFor(() => {
      expect(mockedGetMyReservations).toHaveBeenLastCalledWith({
        cursor: 20,
        size: 10,
        status: 'IN_PROGRESS',
      })
    })
  })

  it('does not request the same next reservation page twice when the sentinel intersects repeatedly', async () => {
    const { triggerIntersect } = mockIntersectionObserver()

    mockedGetMyReservations
      .mockResolvedValueOnce({
        reservations: [
          {
            reservationId: 12,
            restaurantId: 34,
            restaurantName: '스시 하시',
            reservedAt: '2026-07-20T18:30:00',
            adultCount: 2,
            reservationStatus: 'REQUESTED',
            confirmDDay: 3,
          },
        ],
        nextCursor: 20,
        hasNext: true,
        totalCount: 2,
      })
      .mockResolvedValueOnce({
        reservations: [
          {
            reservationId: 13,
            restaurantId: 35,
            restaurantName: '라멘 하시',
            reservedAt: '2026-07-21T12:00:00',
            adultCount: 1,
            reservationStatus: 'CONTACTING',
            confirmDDay: 2,
          },
        ],
        hasNext: false,
        totalCount: 2,
      })

    renderMyReservationsPage()

    expect(await screen.findByText('스시 하시')).toBeInTheDocument()

    triggerIntersect()
    triggerIntersect()

    expect(await screen.findByText('라멘 하시')).toBeInTheDocument()
    expect(mockedGetMyReservations).toHaveBeenCalledTimes(2)
  })

  it('keeps rendered reservations and retries the failed next page on demand', async () => {
    const { triggerIntersect } = mockIntersectionObserver()

    mockedGetMyReservations
      .mockResolvedValueOnce({
        reservations: [
          {
            reservationId: 12,
            restaurantId: 34,
            restaurantName: '스시 하시',
            reservedAt: '2026-07-20T18:30:00',
            adultCount: 2,
            reservationStatus: 'REQUESTED',
            confirmDDay: 3,
          },
        ],
        nextCursor: 20,
        hasNext: true,
        totalCount: 2,
      })
      .mockRejectedValueOnce(new Error('next page failed'))
      .mockResolvedValueOnce({
        reservations: [
          {
            reservationId: 13,
            restaurantId: 35,
            restaurantName: '라멘 하시',
            reservedAt: '2026-07-21T12:00:00',
            adultCount: 1,
            reservationStatus: 'CONTACTING',
            confirmDDay: 2,
          },
        ],
        hasNext: false,
        totalCount: 2,
      })

    renderMyReservationsPage()

    expect(await screen.findByText('스시 하시')).toBeInTheDocument()

    triggerIntersect()

    const retryButton = await screen.findByRole('button', { name: '다시 시도' })
    expect(screen.getByText('스시 하시')).toBeInTheDocument()
    expect(
      screen.getByText('예약 정보를 더 불러오지 못했습니다.'),
    ).toBeInTheDocument()

    triggerIntersect()
    expect(mockedGetMyReservations).toHaveBeenCalledTimes(2)

    fireEvent.click(retryButton)

    expect(await screen.findByText('라멘 하시')).toBeInTheDocument()
    expect(mockedGetMyReservations).toHaveBeenLastCalledWith({
      cursor: 20,
      size: 10,
      status: 'IN_PROGRESS',
    })
    expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
  })

  it('keeps unreviewable visited reservations without a restaurant id and disables review navigation', async () => {
    mockedGetVisitedReservations.mockResolvedValue({
      content: [
        {
          reservationId: 32,
          restaurantId: undefined,
          restaurantName: '어디든 예약',
          visitedAt: '2026-07-11T18:30:00',
          adultCount: 1,
          reviewStatus: 'UNREVIEWED',
          reviewable: false,
          reviewUnavailableReason: 'UNSUPPORTED_RESERVATION_TYPE',
        },
      ],
      hasNext: false,
      totalCount: 1,
    })

    renderMyReservationsPage(`${ROUTES.myReservations}?status=VISITED`)

    expect(await screen.findByText('어디든 예약')).toBeInTheDocument()
    expect(
      screen.queryByText('리뷰 작성이 어려운 예약이에요'),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('이 맛집 어떠셨나요?')).not.toBeInTheDocument()
    expect(screen.queryByText('리뷰 작성 완료!')).not.toBeInTheDocument()
  })

  it('renders deleted reviews as a non-interactive status', async () => {
    mockedGetVisitedReservations.mockResolvedValue({
      content: [
        {
          reservationId: 33,
          restaurantId: 43,
          restaurantName: '삭제된 리뷰 식당',
          visitedAt: '2026-07-11T18:30:00',
          adultCount: 1,
          reviewStatus: 'DELETED',
          reviewable: false,
        },
      ],
      hasNext: false,
      totalCount: 1,
    })

    renderMyReservationsPage(`${ROUTES.myReservations}?status=VISITED`)

    const deletedReviewStatus =
      await screen.findByText('리뷰가 삭제된 예약입니다')

    expect(deletedReviewStatus).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '리뷰가 삭제된 예약입니다' }),
    ).not.toBeInTheDocument()
    fireEvent.click(deletedReviewStatus)
    expect(screen.getByTestId('location-path')).toHaveTextContent(
      ROUTES.myReservations,
    )
  })

  it('cancels an upcoming reservation and shows the server message', async () => {
    mockedGetMyReservations
      .mockResolvedValueOnce({
        reservations: [
          {
            reservationId: 21,
            restaurantId: 34,
            restaurantName: '스시 하시',
            reservedAt: '2026-07-20T18:30:00',
            adultCount: 2,
            reservationStatus: 'CONFIRMED',
          },
        ],
        hasNext: false,
        totalCount: 1,
      })
      .mockResolvedValue({
        reservations: [
          {
            reservationId: 21,
            restaurantId: 34,
            restaurantName: '스시 하시',
            reservedAt: '2026-07-20T18:30:00',
            adultCount: 2,
            reservationStatus: 'CANCELED',
          },
        ],
        hasNext: false,
        totalCount: 1,
      })

    renderMyReservationsPage(`${ROUTES.myReservations}?status=UPCOMING`)

    const cancelButton = await screen.findByRole('button', {
      name: '취소하기',
    })
    const list = screen.getByRole('region', { name: '예약 목록' })
    list.scrollTop = 240
    fireEvent.click(cancelButton)
    const dialog = screen.getByRole('alertdialog')
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: '예약 취소하기',
      }),
    )

    await waitFor(() => {
      expect(mockedCancelReservation.mock.calls.map(([id]) => id)).toEqual([21])
      expect(mockShowToast).toHaveBeenCalledTimes(1)
      expect(mockShowToast).toHaveBeenCalledWith({
        children: '예약 취소 요청이 완료되었습니다',
      })
      expect(mockedGetMyReservations).toHaveBeenLastCalledWith({
        cursor: null,
        size: 10,
        status: 'CANCELED',
      })
      expect(list.scrollTop).toBe(0)
    })
  })

  it('keeps the cancel dialog open when the close button is pressed immediately after confirm', async () => {
    let resolveCancel: (
      value: Awaited<ReturnType<typeof cancelReservation>>,
    ) => void
    const cancelPromise = new Promise<
      Awaited<ReturnType<typeof cancelReservation>>
    >((resolve) => {
      resolveCancel = resolve
    })

    mockedCancelReservation.mockReturnValue(cancelPromise)
    mockedGetMyReservations.mockResolvedValue({
      reservations: [
        {
          reservationId: 21,
          restaurantId: 34,
          restaurantName: '스시 하시',
          reservedAt: '2026-07-20T18:30:00',
          adultCount: 2,
          reservationStatus: 'CONFIRMED',
        },
      ],
      hasNext: false,
      totalCount: 1,
    })

    renderMyReservationsPage(`${ROUTES.myReservations}?status=UPCOMING`)

    fireEvent.click(await screen.findByRole('button', { name: '취소하기' }))
    const dialog = screen.getByRole('alertdialog')

    fireEvent.click(
      within(dialog).getByRole('button', { name: '예약 취소하기' }),
    )
    fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }))

    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    resolveCancel!({
      message: '예약 취소 요청이 완료되었습니다',
      reservation: {
        reservationId: 21,
        restaurantId: 34,
        restaurantName: '스시 하시',
        reservedAt: '2026-07-20T18:30:00',
        adultCount: 2,
        reservationStatus: 'CANCELED',
      },
    })
  })
})
