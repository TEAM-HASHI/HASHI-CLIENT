import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReservationsPage } from '@/pages/reservations/ReservationsPage'
import {
  useCompleteReservationRefundMutation,
  useReservationAlternativesQuery,
  useReservationUserQuery,
  useReservationsQuery,
  useSaveReservationAlternativesMutation,
  useUpdateReservationStatusMutation,
} from '@/shared/api/adminHooks'

vi.mock('@/shared/api/adminHooks', () => ({
  useCompleteReservationRefundMutation: vi.fn(),
  useReservationAlternativesQuery: vi.fn(),
  useSaveReservationAlternativesMutation: vi.fn(),
  useReservationUserQuery: vi.fn(),
  useReservationsQuery: vi.fn(),
  useUpdateReservationStatusMutation: vi.fn(),
}))

const useReservationsQueryMock = vi.mocked(useReservationsQuery)
const useReservationUserQueryMock = vi.mocked(useReservationUserQuery)
const useUpdateReservationStatusMutationMock = vi.mocked(
  useUpdateReservationStatusMutation,
)
const mutateMock = vi.fn()
const saveAlternatives = vi.fn()
const completeRefund = vi.fn()

const reservation = {
  adultCount: 2,
  amount: 30_000,
  childCount: 1,
  confirmDDay: 3,
  id: 91,
  paymentStatus: 'PAID' as const,
  paymentWaitStartedAt: null,
  paymentDeadline: null,
  refundedAmount: null,
  refundedAt: null,
  requestNote: '창가 자리 부탁드립니다.',
  reservationStatus: 'REQUESTED' as const,
  reservationType: 'STANDARD' as const,
  reservedAt: '2026-07-20T18:30:00',
  reserverName: '김하시',
  restaurantAddress: '도쿄도 시부야구',
  restaurantId: 7,
  restaurantImageUrl: '',
  restaurantName: '하시 스시',
  teenCount: 1,
  usedPoint: 1_000,
  userId: 3,
}

const createReservationsQueryResult = ({
  isFetching = false,
}: { isFetching?: boolean } = {}) =>
  ({
    data: {
      page: 0,
      reservations: [reservation],
      size: 20,
      totalCount: 21,
      totalPages: 2,
    },
    isError: false,
    isFetching,
    isLoading: false,
    refetch: vi.fn(),
  }) as unknown as ReturnType<typeof useReservationsQuery>

describe('ReservationsPage', () => {
  beforeEach(() => {
    mutateMock.mockReset()
    saveAlternatives.mockReset()
    completeRefund.mockReset()
    useReservationsQueryMock.mockReset()
    useReservationUserQueryMock.mockReset()
    useUpdateReservationStatusMutationMock.mockReset()

    useReservationsQueryMock.mockReturnValue(createReservationsQueryResult())
    useReservationUserQueryMock.mockReturnValue({
      data: {
        birthDate: '1999-01-01',
        email: 'hashi@example.com',
        nameEng: 'HASHI KIM',
        nickname: '하시',
        phone: '010-1234-5678',
        userId: 3,
      },
      isError: false,
      isLoading: false,
    } as ReturnType<typeof useReservationUserQuery>)
    useUpdateReservationStatusMutationMock.mockReturnValue({
      error: null,
      isError: false,
      isPending: false,
      mutate: mutateMock,
      reset: vi.fn(),
    } as unknown as ReturnType<typeof useUpdateReservationStatusMutation>)
    vi.mocked(useReservationAlternativesQuery).mockReturnValue({
      data: { restaurants: [], rebookedReservationId: null },
      isFetching: false,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useReservationAlternativesQuery>)
    vi.mocked(useSaveReservationAlternativesMutation).mockReturnValue({
      mutate: saveAlternatives,
    } as unknown as ReturnType<typeof useSaveReservationAlternativesMutation>)
    vi.mocked(useCompleteReservationRefundMutation).mockReturnValue({
      mutate: completeRefund,
    } as unknown as ReturnType<typeof useCompleteReservationRefundMutation>)
  })

  it('preserves the original request note including whitespace and newlines', () => {
    const requestNote = '  창가 자리\n부탁드립니다.  '
    const result = createReservationsQueryResult()
    result.data!.reservations = [{ ...reservation, requestNote }]
    useReservationsQueryMock.mockReturnValue(result)
    render(<ReservationsPage />)

    const header = screen.getByRole('columnheader', { name: '요청사항' })
    const index = Array.from(header.parentElement!.children).indexOf(header)
    const row = screen.getByText('RSV-91').closest('tr')!
    expect(row.children[index].textContent).toBe(requestNote)
  })

  it('uses only server-supported filters and pagination', async () => {
    const user = userEvent.setup()
    render(<ReservationsPage />)

    expect(screen.getByText('하시 스시')).toBeInTheDocument()
    expect(screen.getByText('김하시')).toBeInTheDocument()
    expect(screen.queryByLabelText('Mock 상태')).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/검색/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('날짜')).not.toBeInTheDocument()
    expect(screen.queryByText('1 / 2 페이지')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1페이지' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await user.click(screen.getByRole('button', { name: '2페이지' }))

    expect(useReservationsQueryMock).toHaveBeenLastCalledWith({
      page: 1,
      size: 20,
    })
  })

  it('announces updates and disables reservation pagination while fetching', () => {
    useReservationsQueryMock.mockReturnValue(
      createReservationsQueryResult({ isFetching: true }),
    )

    render(<ReservationsPage />)

    expect(screen.getByRole('status')).toHaveTextContent('목록 갱신 중')
    expect(
      within(screen.getByRole('navigation', { name: '관리자 목록 페이지' }))
        .getAllByRole('button')
        .every((button) => button.hasAttribute('disabled')),
    ).toBe(true)
  })

  it('loads the selected reservation user in a drawer', async () => {
    const user = userEvent.setup()
    render(<ReservationsPage />)

    expect(useReservationUserQueryMock).toHaveBeenLastCalledWith(null)
    await user.click(screen.getByRole('button', { name: '예약자 보기' }))

    expect(useReservationUserQueryMock).toHaveBeenLastCalledWith(91)
    expect(
      screen.getByRole('dialog', { name: '예약자 정보' }),
    ).toHaveTextContent('hashi@example.com')
  })

  it('warns on active reservations for the same restaurant in the same minute', () => {
    useReservationsQueryMock.mockReturnValue({
      data: {
        page: 0,
        reservations: [
          reservation,
          {
            ...reservation,
            id: 92,
            reservationStatus: 'CONFIRMED',
            reservedAt: '2026-07-20T18:30:59',
            reserverName: '이하시',
          },
          {
            ...reservation,
            id: 93,
            reservationStatus: 'CANCELED',
            reserverName: '박취소',
          },
          {
            ...reservation,
            id: 94,
            reserverName: '최다른식당',
            restaurantId: 8,
          },
          {
            ...reservation,
            id: 95,
            reservedAt: '2026-07-20T18:31:00',
            reserverName: '정다른시간',
          },
        ],
        size: 20,
        totalCount: 5,
        totalPages: 1,
      },
      isError: false,
      isFetching: false,
      isLoading: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useReservationsQuery>)

    render(<ReservationsPage />)

    expect(screen.getAllByText('동일 시간 2건')).toHaveLength(2)
    expect(screen.getByText('김하시').closest('tr')).toHaveClass('bg-red-50')
    expect(screen.getByText('이하시').closest('tr')).toHaveClass('bg-red-50')
    expect(screen.getByText('박취소').closest('tr')).not.toHaveClass(
      'bg-red-50',
    )
    expect(screen.getByText('최다른식당').closest('tr')).not.toHaveClass(
      'bg-red-50',
    )
    expect(screen.getByText('정다른시간').closest('tr')).not.toHaveClass(
      'bg-red-50',
    )
  })

  it('changes a reservation to a documented status', async () => {
    const user = userEvent.setup()
    render(<ReservationsPage />)

    await user.click(screen.getByRole('button', { name: '예약 상태 변경' }))
    await user.click(screen.getByRole('button', { name: /변경할 상태 요청됨/ }))
    await user.click(await screen.findByRole('option', { name: '예약 확정' }))
    await user.click(screen.getByRole('button', { name: '상태 변경' }))

    await waitFor(() =>
      expect(mutateMock).toHaveBeenCalledWith(
        { reservationId: 91, status: 'CONFIRMED' },
        expect.any(Object),
      ),
    )
  })

  it('offers awaiting payment instead of direct confirmation for a paid-fee pending reservation', async () => {
    const user = userEvent.setup()
    const result = createReservationsQueryResult()
    result.data!.reservations = [
      {
        ...reservation,
        paymentStatus: 'PENDING',
        reservationStatus: 'CONTACTING',
      },
    ]
    useReservationsQueryMock.mockReturnValue(result)
    render(<ReservationsPage />)

    await user.click(screen.getByRole('button', { name: '예약 상태 전체' }))
    await user.click(screen.getByRole('option', { name: '입금 대기' }))
    expect(useReservationsQueryMock).toHaveBeenLastCalledWith({
      page: 0,
      size: 20,
      status: 'AWAITING_PAYMENT',
    })
    await user.click(screen.getByRole('button', { name: '예약 상태 변경' }))
    await user.click(
      screen.getByRole('button', { name: /변경할 상태 연락 중/ }),
    )
    expect(
      screen.queryByRole('option', { name: '예약 확정' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: '입금 대기' }))
    expect(screen.getByText(/입금 안내가 시작/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '상태 변경' }))
    expect(mutateMock).toHaveBeenCalledWith(
      { reservationId: 91, status: 'AWAITING_PAYMENT' },
      expect.any(Object),
    )
  })

  it('saves ordered alternatives atomically without sending a separate status change', async () => {
    const user = userEvent.setup()
    const result = createReservationsQueryResult()
    result.data!.reservations = [{ ...reservation, paymentStatus: 'PENDING' }]
    useReservationsQueryMock.mockReturnValue(result)
    render(<ReservationsPage />)

    await user.click(screen.getByRole('button', { name: '실패·대안' }))
    const first = screen.getByRole('textbox', { name: '대안 식당 ID 1' })
    await user.type(first, String(reservation.restaurantId))
    expect(screen.getByRole('button', { name: '실패 처리' })).toBeDisabled()
    await user.clear(first)
    await user.type(first, '12')
    await user.type(
      screen.getByRole('textbox', { name: '대안 식당 ID 2' }),
      '9',
    )
    await user.click(screen.getByRole('button', { name: '실패 처리' }))
    expect(useReservationAlternativesQuery).toHaveBeenCalledWith(91)
    expect(saveAlternatives).toHaveBeenCalledExactlyOnceWith(
      [12, 9],
      expect.any(Object),
    )
    expect(mutateMock).not.toHaveBeenCalled()
  })

  it('records only an explicit valid refund on an eligible reservation', async () => {
    const user = userEvent.setup()
    const result = createReservationsQueryResult()
    result.data!.reservations = [
      {
        ...reservation,
        reservationStatus: 'CANCELED',
        paymentWaitStartedAt: '2026-12-16T09:00:00Z',
        paymentDeadline: '2026-12-17T09:00:00Z',
      },
    ]
    useReservationsQueryMock.mockReturnValue(result)
    render(<ReservationsPage />)

    expect(screen.getByText(/입금 기한/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '환불 기록' }))
    const amount = screen.getByRole('textbox', { name: '실제 환불 금액 (원)' })
    const confirm = screen.getByRole('button', { name: '환불 완료 기록' })
    expect(confirm).toBeDisabled()
    await user.type(amount, '30001')
    expect(confirm).toBeDisabled()
    await user.clear(amount)
    await user.type(amount, '4000')
    await user.click(confirm)
    expect(completeRefund).toHaveBeenCalledExactlyOnceWith(
      4000,
      expect.any(Object),
    )
  })
})
