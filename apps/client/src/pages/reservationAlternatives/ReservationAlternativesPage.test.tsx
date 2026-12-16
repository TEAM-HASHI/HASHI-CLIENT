import '@testing-library/jest-dom/vitest'

import { QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { Suspense } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getReservationAlternatives } from '@/pages/reservationAlternatives/api/getReservationAlternatives'
import { startReservationRebook } from '@/pages/reservationAlternatives/api/startReservationRebook'
import { ReservationAlternativesPage } from '@/pages/reservationAlternatives/ReservationAlternativesPage'
import { ApiError } from '@/shared/api/apiError'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'
import { createQueryClient } from '@/shared/lib/queryClient'

const { mockNavigate, mockParams, mockShowToast } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockParams: { reservationId: '12' },
  mockShowToast: vi.fn(),
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    Navigate: ({ to }: { to: string }) => <div>redirect:{to}</div>,
    useNavigate: () => mockNavigate,
    useParams: () => mockParams,
  }
})

vi.mock('@hashi/hds-ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@hashi/hds-ui')>()),
  showToast: mockShowToast,
}))

vi.mock(
  '@/pages/reservationAlternatives/api/getReservationAlternatives',
  () => ({ getReservationAlternatives: vi.fn() }),
)

vi.mock(
  '@/pages/reservationAlternatives/api/startReservationRebook',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@/pages/reservationAlternatives/api/startReservationRebook')
    >()),
    startReservationRebook: vi.fn(),
  }),
)

const reservation = {
  reservationId: 12,
  reservationType: 'STANDARD',
  reserverName: '김하시',
  restaurantId: 7,
  restaurantName: '야키토리 무사시',
  restaurantImageUrl: null,
  reservedAt: '2030-11-12T18:00:00',
  adultCount: 2,
  teenCount: 0,
  childCount: 0,
  requestNote: '창가 자리',
} as const

const createRestaurant = (id: number) => ({
  restaurantId: id,
  name: `대안 ${id}`,
  area: '도쿄',
  foodCategory: 'grill',
  rating: id === 3 ? null : 4.8,
  imageUrls: ['https://img/a.jpg'],
})

const createResponse = (overrides = {}, restaurantCount = 0) => ({
  reservation,
  alternatives: {
    restaurants: Array.from({ length: restaurantCount }, (_, i) =>
      createRestaurant(i + 1),
    ),
  },
  expired: false,
  sameRestaurantAvailable: true,
  rejectedTimes: [],
  ...overrides,
})

const errorBody = {
  success: false as const,
  message: '',
  data: null,
  timestamp: '',
  path: '',
}

const renderPage = () =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <Suspense fallback={null}>
        <MemoryRouter initialEntries={['/reservations/12/alternatives']}>
          <ReservationAlternativesPage />
        </MemoryRouter>
      </Suspense>
    </QueryClientProvider>,
  )

const mockAlternatives = (response: unknown) =>
  vi.mocked(getReservationAlternatives).mockResolvedValue(response as never)

describe('ReservationAlternativesPage', () => {
  beforeEach(() => {
    mockParams.reservationId = '12'
  })
  afterEach(() => {
    cleanup()
    clearAuthSession()
    vi.clearAllMocks()
  })

  it('keeps review alternatives readable but blocks starting a new reservation', async () => {
    startAuthenticatedSession('review-access', 42, true)
    mockAlternatives(createResponse())
    renderPage()

    fireEvent.click(await screen.findByText('다른 시간으로 예약하기'))
    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledExactlyOnceWith({
        children: '이 심사 계정은 조회만 가능합니다.',
      }),
    )
    expect(startReservationRebook).not.toHaveBeenCalled()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('대안 식당이 4개여도 3개만 표시한다', async () => {
    mockAlternatives(createResponse({}, 4))
    renderPage()

    await screen.findByText('이런 식당은 어떠세요?')
    expect(screen.queryAllByText(/^대안 \d$/)).toHaveLength(3)
    expect(screen.queryByText('대안 4')).toBeNull()
  })

  it.each([
    ['404', new ApiError({ ...errorBody, code: 'RESERVATION-001' }, 404)],
    [
      '409 RESERVATION-009',
      new ApiError({ ...errorBody, code: 'RESERVATION-009' }, 409),
    ],
  ])('조회가 %s이면 NotFound 화면을 표시한다', async (_, error) => {
    vi.mocked(getReservationAlternatives).mockRejectedValue(error)
    renderPage()

    expect(await screen.findByText('404 페이지')).toBeInTheDocument()
    expect(screen.queryByText('예약 실패')).toBeNull()
  })

  it.each([0, 1, 3])('대안 식당 %i개를 표시한다', async (count) => {
    mockAlternatives(createResponse({}, count))
    renderPage()

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      '예약 가능한 자리가 없어요',
    )
    expect(
      screen.getByText('원하는 시간을 선택해 예약을 다시 요청할 수 있어요.'),
    ).toBeVisible()
    expect(screen.getByText('11.12(화)·18:00·성인 2명')).toBeVisible()
    expect(screen.queryAllByText(/^대안 \d$/)).toHaveLength(count)
    expect(screen.queryByText('이런 식당은 어떠세요?') !== null).toBe(count > 0)
  })

  it('잘못된 예약 id는 홈으로 보낸다', () => {
    mockParams.reservationId = 'abc'
    renderPage()

    expect(screen.getByText('redirect:/')).toBeVisible()
  })

  it('돌아갈 화면이 없으면 뒤로가기는 홈으로 보낸다', async () => {
    mockAlternatives(createResponse({}))
    renderPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '이전 페이지로 이동' }),
    )
    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })

  it('이미 재요청한 예약은 만료보다 새 예약 상세를 우선한다', async () => {
    mockAlternatives(
      createResponse({
        expired: true,
        alternatives: { restaurants: [], rebookedReservationId: 42 },
      }),
    )
    renderPage()
    expect(await screen.findByText('redirect:/reservations/42')).toBeVisible()
  })

  it('만료 응답이면 만료 화면을 표시한다', async () => {
    mockAlternatives(createResponse({ expired: true }))
    renderPage()

    expect(await screen.findByText('선택 시간이 지났어요.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '내 예약' }))
    expect(mockNavigate).toHaveBeenCalledWith('/my-reservations')
    fireEvent.click(screen.getByRole('button', { name: '다른 식당 둘러보기' }))
    expect(mockNavigate).toHaveBeenCalledWith('/')
    expect(screen.queryByText('다른 시간으로 예약하기')).toBeNull()
  })

  it('sameRestaurantAvailable이 false면 재요청 버튼을 숨긴다', async () => {
    mockAlternatives(createResponse({ sameRestaurantAvailable: false }))
    renderPage()

    await screen.findByText('예약 실패')
    expect(screen.queryByText('다른 시간으로 예약하기')).toBeNull()
  })

  it('시작 성공 시 prefill state와 함께 예약하기 화면으로 이동한다', async () => {
    mockAlternatives(createResponse())
    vi.mocked(startReservationRebook).mockResolvedValue({
      reservation,
      rejectedTimes: ['2030-11-12T18:00:00'],
      rebookToken: 'token-1',
      rebookedReservationId: null,
    } as never)
    renderPage()

    fireEvent.click(await screen.findByText('다른 시간으로 예약하기'))
    expect(screen.queryByRole('navigation')).toBeNull()

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(
        '/restaurants/7/reservations/new',
        {
          state: {
            reservationPrefill: {
              restaurantId: '7',
              guestName: '김하시',
              guests: { adult: 2, teen: 0, child: 0 },
              date: '2030-11-12',
              requestNote: '창가 자리',
              rebook: {
                reservationId: '12',
                rejectedTimes: ['2030-11-12T18:00:00'],
                rebookToken: 'token-1',
              },
            },
          },
        },
      ),
    )
  })

  it('이미 재요청한 예약이면 해당 예약 상세로 이동한다', async () => {
    mockAlternatives(createResponse())
    vi.mocked(startReservationRebook).mockResolvedValue({
      reservation,
      rejectedTimes: [],
      rebookToken: null,
      rebookedReservationId: 99,
    } as never)
    renderPage()

    fireEvent.click(await screen.findByText('다른 시간으로 예약하기'))

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith('/reservations/99'),
    )
  })

  it('시작이 410 RESERVATION-013이면 만료 화면으로 전환하고 토스트는 없다', async () => {
    mockAlternatives(createResponse())
    vi.mocked(startReservationRebook).mockRejectedValue(
      new ApiError({ ...errorBody, code: 'RESERVATION-013' }, 410),
    )
    renderPage()

    fireEvent.click(await screen.findByText('다른 시간으로 예약하기'))

    expect(await screen.findByText('선택 시간이 지났어요.')).toBeVisible()
    expect(screen.getByRole('navigation')).toBeVisible()
    expect(mockShowToast).not.toHaveBeenCalled()
  })

  it('그 외 시작 오류는 토스트를 한 번만 띄운다', async () => {
    mockAlternatives(createResponse())
    vi.mocked(startReservationRebook).mockRejectedValue(new Error('boom'))
    renderPage()

    fireEvent.click(await screen.findByText('다른 시간으로 예약하기'))

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledTimes(1))
    expect(screen.getByText('예약 실패')).toBeVisible()
  })

  it('대안 식당을 누르면 prefill과 함께 식당 상세로 이동한다', async () => {
    mockAlternatives(createResponse({}, 2))
    renderPage()

    fireEvent.click(await screen.findByText('대안 2'))

    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/2', {
      state: {
        reservationPrefill: {
          restaurantId: '2',
          guests: { adult: 2, teen: 0, child: 0 },
          date: '2030-11-12',
          time: '18:00',
        },
      },
    })
  })
})
