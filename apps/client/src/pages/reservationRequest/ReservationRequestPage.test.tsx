import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/app/router/path'
import { reservationCompletionQueryKeys } from '@/features/reservation/queries/reservationCompletion'
import { pointQueryKeys } from '@/features/point/queries/pointQueryKeys'
import { createReservation } from '@/pages/reservationRequest/api/createReservation'
import { rebookReservation } from '@/pages/reservationRequest/api/rebookReservation'
import { ReservationRequestPage } from '@/pages/reservationRequest/ReservationRequestPage'

const { mockLocationState, mockNavigate } = vi.hoisted(() => ({
  mockLocationState: {
    current: undefined as unknown,
  },
  mockNavigate: vi.fn(),
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useLocation: () => ({ state: mockLocationState.current }),
    useNavigate: () => mockNavigate,
  }
})

vi.mock('@/pages/reservationRequest/api/createReservation', () => ({
  createReservation: vi.fn(),
}))
vi.mock('@/pages/reservationRequest/api/rebookReservation', () => ({
  rebookReservation: vi.fn(),
}))

vi.mock('@/features/point/api/getMyPointBalance', () => ({
  getMyPointBalance: vi.fn().mockResolvedValue({ availablePoint: 7_000 }),
}))

const mockedCreateReservation = vi.mocked(createReservation)
const mockedRebookReservation = vi.mocked(rebookReservation)

const reservationDraft = {
  restaurantId: '10',
  restaurantName: '야키니쿠 리키마루 이케부쿠로 히가시구치 텐',
  restaurantAddress: '도쿄도 주오구 긴자 1-1',
  restaurantImageUrl: 'https://example.com/restaurant.webp',
  reservationFee: 5_000,
  guestName: '김하시',
  guests: {
    adult: 2,
    teen: 0,
    child: 0,
  },
  date: '2026-06-01',
  time: '11:00',
  requestNote: '',
}

const completionResponse = {
  reservationId: 31,
  reserverName: '김하시',
  restaurantName: '리키마루',
  restaurantAddress: '도쿄도 주오구 긴자 1-1',
  reservedAt: '2026-06-01T11:00:00',
  adultCount: 2,
  teenCount: 0,
  childCount: 0,
  reservationStatus: 'REQUESTED' as const,
}

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
      queries: { retry: false, staleTime: Number.POSITIVE_INFINITY },
    },
  })

  queryClient.setQueryData(pointQueryKeys.myBalance(), {
    availablePoint: 7_000,
  })

  render(
    <QueryClientProvider client={queryClient}>
      <ReservationRequestPage />
    </QueryClientProvider>,
  )
  return queryClient
}

describe('ReservationRequestPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 4, 31, 12))
    mockLocationState.current = reservationDraft
    mockedCreateReservation.mockReset()
    mockedCreateReservation.mockResolvedValue(completionResponse)
    mockedRebookReservation.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
    cleanup()
    mockLocationState.current = undefined
    mockNavigate.mockClear()
  })

  it('renders reservation request information from location state', () => {
    renderPage()

    expect(screen.getByText('예약하기')).toBeInTheDocument()
    expect(
      screen.getByText('야키니쿠 리키마루 이케부쿠로 히가시구치 텐'),
    ).toBeInTheDocument()
    expect(screen.getByText('김하시')).toBeInTheDocument()
    expect(screen.getByText('어른 2명')).toBeInTheDocument()
    expect(screen.getByText('도쿄도 주오구 긴자 1-1')).toBeInTheDocument()
    expect(screen.getByText('2026.6.1. 11:00')).toBeInTheDocument()
    expect(screen.getByText('5000원')).toBeInTheDocument()
    expect(screen.getByText('7,000원')).toBeInTheDocument()
  })

  it.each([
    { guests: { adult: 0, teen: 0, child: 0 } },
    { guests: { adult: -1, teen: 0, child: 0 } },
    { guestName: ' ' },
    { date: '2026-02-31' },
    { time: '99:99' },
  ])(
    'returns home without submitting an invalid draft: %j',
    async (overrides) => {
      mockLocationState.current = { ...reservationDraft, ...overrides }
      renderPage()
      await waitFor(() =>
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.home, {
          replace: true,
        }),
      )
      expect(
        screen.queryByRole('button', { name: '예약 요청' }),
      ).not.toBeInTheDocument()
      expect(mockedCreateReservation).not.toHaveBeenCalled()
    },
  )

  it.each(['restaurant', 'anywhere'] as const)(
    'blocks a %s reservation when midnight passes while confirmation is open',
    (source) => {
      const draft =
        source === 'anywhere'
          ? {
              ...reservationDraft,
              source,
              restaurantId: null,
              restaurantImageUrl: null,
            }
          : reservationDraft
      mockLocationState.current = draft
      vi.setSystemTime(new Date(2026, 4, 31, 23, 59))
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: '예약 요청' }))
      const dialog = screen.getByRole('alertdialog', {
        name: '예약을 진행할까요?',
      })
      vi.setSystemTime(new Date(2026, 5, 1, 0, 0))
      fireEvent.click(within(dialog).getByRole('button', { name: '예약' }))
      expect(mockedCreateReservation).not.toHaveBeenCalled()
      expect(mockNavigate).toHaveBeenCalledWith(-1)
    },
  )

  it('blocks a draft that was already in the past before confirmation', () => {
    vi.setSystemTime(new Date(2026, 5, 2, 12))
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: '예약 요청' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '예약',
      }),
    )
    expect(mockedCreateReservation).not.toHaveBeenCalled()
    expect(mockNavigate).toHaveBeenCalled()
  })

  it('shows the default image when the restaurant image fails to load', () => {
    renderPage()

    const restaurantImageName =
      '야키니쿠 리키마루 이케부쿠로 히가시구치 텐 식당 이미지'
    const restaurantImage = screen.getByRole('img', {
      name: restaurantImageName,
    })

    fireEvent.error(restaurantImage)

    expect(restaurantImage).not.toBeInTheDocument()
  })

  it('returns home when reservation draft state is missing', async () => {
    mockLocationState.current = undefined

    renderPage()

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(ROUTES.home, { replace: true })
    })
    expect(screen.queryByText('예약하기')).not.toBeInTheDocument()
  })

  it('renders anywhere reservation state with user input and placeholder image', () => {
    mockLocationState.current = {
      source: 'anywhere',
      restaurantId: null,
      restaurantName: '키츠라멘',
      restaurantAddress: '도쿄 키츠라멘 본점',
      restaurantImageUrl: null,
      guestName: '김하시',
      guests: {
        adult: 1,
        teen: 0,
        child: 0,
      },
      date: '2026-06-02',
      time: '11:30',
      requestNote: '',
    }

    renderPage()

    expect(screen.getByText('키츠라멘')).toBeInTheDocument()
    expect(screen.getByText('도쿄 키츠라멘 본점')).toBeInTheDocument()
    expect(
      screen.queryByText('도쿄 키츠라멘 본점도쿄 키츠라멘 본점'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: '어디든 예약 식당 기본 이미지' }),
    ).toBeInTheDocument()
    expect(screen.getByText('어른 1명')).toBeInTheDocument()
    expect(screen.getByText('2026.6.2. 11:30')).toBeInTheDocument()
  })

  it('normalizes point input and clamps it to the maximum usable point', () => {
    renderPage()

    const pointInput = screen.getByLabelText('사용 포인트')

    fireEvent.change(pointInput, {
      target: { value: 'abc9000원' },
    })

    expect(pointInput).toHaveValue('5000')
    expect(screen.getByText('2,000원')).toBeInTheDocument()
    expect(screen.getByText('0원')).toBeInTheDocument()
  })

  it('uses all usable points when use-all button is clicked', () => {
    renderPage()

    const useAllPointsButton = screen.getByRole('button', {
      name: '전액사용',
    })

    fireEvent.click(useAllPointsButton)

    expect(screen.getByLabelText('사용 포인트')).toHaveValue('5000')
    expect(screen.getByText('2,000원')).toBeInTheDocument()
    expect(screen.getByText('0원')).toBeInTheDocument()
  })

  it('allows editing the point input after use-all is applied', async () => {
    const user = userEvent.setup()
    renderPage()

    const pointInput = screen.getByLabelText('사용 포인트')

    await user.click(screen.getByRole('button', { name: '전액사용' }))
    await user.click(pointInput)
    await user.keyboard('{Backspace}')

    expect(pointInput).toHaveValue('500')
    expect(screen.getByText('6,500원')).toBeInTheDocument()
    expect(screen.getByText('4500원')).toBeInTheDocument()
  })

  it('keeps the confirmation open on Escape and shows payment guidance at zero cost', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(screen.getByRole('button', { name: '전액사용' }))
    await user.click(screen.getByRole('button', { name: '예약 요청' }))
    await user.keyboard('{Escape}')
    const dialog = screen.getByRole('alertdialog', {
      name: '예약을 진행할까요?',
    })
    expect(within(dialog).getByText('0원')).toBeVisible()
    expect(
      within(dialog).getByText('결제금은 예약 확정 시 정상처리됩니다.'),
    ).toBeVisible()
    expect(mockedCreateReservation).not.toHaveBeenCalled()
  })

  it('opens and closes the reservation confirm dialog', () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: '예약 요청' }))

    const dialog = screen.getByRole('alertdialog', {
      name: '예약을 진행할까요?',
    })

    expect(dialog).toBeInTheDocument()
    expect(within(dialog).getByText('5,000원')).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }))

    expect(
      screen.queryByRole('alertdialog', { name: '예약을 진행할까요?' }),
    ).not.toBeInTheDocument()
  })

  it('caches the whole creation response and replaces the request page with the complete page', async () => {
    const queryClient = renderPage()

    fireEvent.click(screen.getByRole('button', { name: '예약 요청' }))

    const dialog = screen.getByRole('alertdialog', {
      name: '예약을 진행할까요?',
    })

    fireEvent.click(within(dialog).getByRole('button', { name: '예약' }))

    await waitFor(() => {
      expect(mockedCreateReservation.mock.calls[0]?.[0]).toEqual({
        draft: reservationDraft,
        usedPoint: 0,
      })
      expect(
        queryClient.getQueryData(reservationCompletionQueryKeys.detail(31)),
      ).toEqual(completionResponse)
      expect(mockNavigate).toHaveBeenCalledWith('/reservations/31/complete', {
        replace: true,
      })
    })
  })

  it.each(['REQUESTED', 'CANCELED'] as const)(
    'handles a %s rebook response without treating cancellation as completion',
    async (reservationStatus) => {
      mockLocationState.current = {
        ...reservationDraft,
        rebook: {
          reservationId: '12',
          rejectedTimes: [],
          rebookToken: 'consumed-token',
        },
      }
      const response = { ...completionResponse, reservationStatus }
      mockedRebookReservation.mockResolvedValue(response)
      const queryClient = renderPage()
      queryClient.setQueryData(
        reservationCompletionQueryKeys.detail(31),
        completionResponse,
      )
      fireEvent.click(screen.getByRole('button', { name: '예약 요청' }))
      fireEvent.click(
        within(screen.getByRole('alertdialog')).getByRole('button', {
          name: '예약',
        }),
      )
      await waitFor(() =>
        expect(mockNavigate).toHaveBeenCalledWith(
          reservationStatus === 'CANCELED'
            ? '/reservations/12/alternatives'
            : '/reservations/31/complete',
          { replace: true },
        ),
      )
      expect(
        queryClient.getQueryData(reservationCompletionQueryKeys.detail(31)),
      ).toEqual(reservationStatus === 'CANCELED' ? undefined : response)
      expect(mockedCreateReservation).not.toHaveBeenCalled()
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    },
  )

  it('keeps the confirm dialog, draft and used points when reservation creation fails', async () => {
    mockedCreateReservation.mockRejectedValue(new Error('request failed'))
    renderPage()
    fireEvent.change(screen.getByLabelText('사용 포인트'), {
      target: { value: '1000' },
    })

    fireEvent.click(screen.getByRole('button', { name: '예약 요청' }))

    const dialog = screen.getByRole('alertdialog', {
      name: '예약을 진행할까요?',
    })
    fireEvent.click(within(dialog).getByRole('button', { name: '예약' }))

    await waitFor(() => {
      expect(mockedCreateReservation).toHaveBeenCalledTimes(1)
    })
    expect(dialog).toBeInTheDocument()
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(screen.getByLabelText('사용 포인트')).toHaveValue('1000')
    expect(mockLocationState.current).toEqual(reservationDraft)
  })

  it('prevents duplicate requests from immediate repeated confirmation', async () => {
    mockedCreateReservation.mockImplementation(
      () => new Promise(() => undefined),
    )
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: '예약 요청' }))

    const confirmButton = within(
      screen.getByRole('alertdialog', { name: '예약을 진행할까요?' }),
    ).getByRole('button', { name: '예약' })
    fireEvent.click(confirmButton)
    fireEvent.click(confirmButton)

    await waitFor(() => {
      expect(mockedCreateReservation).toHaveBeenCalledTimes(1)
    })
  })

  it('does not close on an immediate cancel before pending UI is rendered', () => {
    mockedCreateReservation.mockImplementation(
      () => new Promise(() => undefined),
    )
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: '예약 요청' }))
    const dialog = screen.getByRole('alertdialog', {
      name: '예약을 진행할까요?',
    })
    const confirm = within(dialog).getByRole('button', { name: '예약' })
    const cancel = within(dialog).getByRole('button', { name: '취소' })
    act(() => {
      confirm.click()
      cancel.click()
    })
    expect(dialog).toBeInTheDocument()
  })

  it('keeps the confirm dialog locked while reservation creation is pending', async () => {
    mockedCreateReservation.mockImplementation(
      () => new Promise(() => undefined),
    )
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: '예약 요청' }))

    const dialog = screen.getByRole('alertdialog', {
      name: '예약을 진행할까요?',
    })
    const confirmButton = within(dialog).getByRole('button', { name: '예약' })
    const cancelButton = within(dialog).getByRole('button', { name: '취소' })
    fireEvent.click(confirmButton)

    await waitFor(() => {
      expect(confirmButton).toBeDisabled()
      expect(cancelButton).toBeDisabled()
    })

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(dialog).toBeInTheDocument()
  })

  it('moves back to the previous history entry from the header action', () => {
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))

    expect(mockNavigate).toHaveBeenCalledWith(-1)
  })
})
