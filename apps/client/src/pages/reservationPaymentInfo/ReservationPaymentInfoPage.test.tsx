import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useNativeNavigation } from '@/app/layout/useNativeNavigation'
import * as backPreview from '@/app/router/installBackPreview'
import {
  getReservationDetail,
  type ReservationDetailResponse,
} from '@/features/reservation/api/getReservationDetail'
import { ReservationPaymentInfoPage } from '@/pages/reservationPaymentInfo/ReservationPaymentInfoPage'
import { HASHI_KAKAO_CHANNEL_URL } from '@/shared/constants/contact'
import { NATIVE_NAVIGATION_CHANNEL } from '@/shared/navigation/nativeNavigation'

vi.mock('@/features/reservation/api/getReservationDetail')

const now = '2026-11-08T04:00:00Z'
const reservation: ReservationDetailResponse = {
  reservationStatus: 'AWAITING_PAYMENT',
  amount: 4000,
  paymentDeadline: '2026-11-08T05:00:00Z',
  reservedAt: '2026-11-12T18:30:00',
  adultCount: 2,
  restaurantName: '야키토리 무사시',
  restaurantArea: '도쿄',
  restaurantFoodCategory: '교자',
  restaurantImageUrl: '/original.jpg',
  restaurantThumbnailImage: { defaultSource: { url: '/thumb.jpg' } },
}

const Detail = () => {
  const location = useLocation()
  return (
    <h1>
      {location.state?.fromNotifications
        ? '알림에서 예약 상세'
        : '기존 예약 상세'}
    </h1>
  )
}

const NativeNavigation = () => {
  useNativeNavigation()
  return null
}

const renderPage = ({
  fromNotifications = false,
  fromReservationList = false,
  id = '12',
  native = false,
}: {
  fromNotifications?: boolean
  fromReservationList?: boolean
  id?: string
  native?: boolean
} = {}) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const paymentPath = `/reservations/${id}/payment`
  const postMessage = vi.fn<(message: string) => void>()
  if (native) {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'HASHIApp/1 HASHINavigation/1 HASHIBackPreview/2',
    )
    vi.stubGlobal('ReactNativeWebView', { postMessage })
    window.history.replaceState(
      { idx: fromNotifications || fromReservationList ? 1 : 0 },
      '',
      paymentPath,
    )
  }

  const rendered = render(
    <QueryClientProvider client={client}>
      <MemoryRouter
        initialEntries={[
          ...(fromNotifications ? ['/notifications'] : []),
          ...(fromReservationList
            ? ['/my-reservations?status=IN_PROGRESS']
            : []),
          {
            pathname: paymentPath,
            state: { fromNotifications, fromReservationList },
          },
        ]}
      >
        {native && <NativeNavigation />}
        <Routes>
          <Route path="/" element={<h1>홈</h1>} />
          <Route path="/notifications" element={<h1>알림 목록</h1>} />
          <Route path="/my-reservations" element={<h1>내 예약 목록</h1>} />
          <Route path="/reservations/:reservationId" element={<Detail />} />
          <Route
            path="/reservations/:reservationId/payment"
            element={<ReservationPaymentInfoPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...rendered, postMessage }
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  window.history.replaceState({}, '', '/')
  vi.mocked(getReservationDetail).mockReset()
})

describe('ReservationPaymentInfoPage', () => {
  it.each([
    { fromNotifications: false, expected: '기존 예약 상세' },
    { fromNotifications: true, expected: '알림 목록' },
  ])(
    '앱 뒤로가기는 진입 경로에 따라 $expected 화면으로 이동한다',
    async ({ fromNotifications, expected }) => {
      vi.setSystemTime(new Date(now))
      vi.mocked(getReservationDetail).mockResolvedValue(reservation)
      vi.spyOn(backPreview, 'getBackPreviewId').mockReturnValue(
        'payment-preview',
      )
      const { postMessage } = renderPage({ native: true, fromNotifications })
      await screen.findByText('4,000원')

      expect(
        postMessage.mock.calls.map(([message]) => JSON.parse(message)),
      ).toContainEqual(
        expect.objectContaining({
          type: 'preview-route',
          previewId: fromNotifications ? 'payment-preview' : null,
        }),
      )
      fireEvent(
        window,
        new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
          detail: { type: 'back', id: 1, expiresAt: Date.now() + 1_000 },
        }),
      )

      expect(screen.getByRole('heading', { name: expected })).toBeVisible()
    },
  )

  it.each([false, true])(
    '예약 목록에서 진입하면 뒤로가기로 목록에 복귀한다 (앱 뒤로가기: %s)',
    async (native) => {
      vi.setSystemTime(new Date(now))
      vi.mocked(getReservationDetail).mockResolvedValue(reservation)
      renderPage({ fromReservationList: true, native })
      await screen.findByText('4,000원')

      if (native) {
        fireEvent(
          window,
          new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
            detail: { type: 'back', id: 1, expiresAt: Date.now() + 1_000 },
          }),
        )
      } else {
        fireEvent.click(
          screen.getByRole('button', { name: '이전 페이지로 이동' }),
        )
      }

      expect(
        screen.getByRole('heading', { name: '내 예약 목록' }),
      ).toBeVisible()
    },
  )

  it('예약 상세 응답의 입금 계좌와 예금주를 표시하고 복사 버튼을 제공한다', async () => {
    vi.setSystemTime(new Date(now))
    vi.mocked(getReservationDetail).mockResolvedValue({
      ...reservation,
      depositAccount: {
        bankName: '테스트 은행',
        accountNumber: '000-000-0000',
        accountHolder: '테스트 예금주',
      },
    })
    renderPage()

    expect(await screen.findByText('테스트 은행 000-000-0000')).toBeVisible()
    expect(screen.getByText('테스트 예금주')).toBeVisible()
    expect(screen.getByRole('button', { name: '계좌번호 복사' })).toBeVisible()
  })

  it('예약 상세에서 받은 입금 금액과 기한을 표시하고 없는 계좌는 복사할 수 없다', async () => {
    vi.setSystemTime(new Date(now))
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    vi.mocked(getReservationDetail).mockResolvedValue(reservation)
    const { container } = renderPage()

    expect(await screen.findByText('4,000원')).toBeVisible()
    expect(screen.getByText('도쿄 · 교자')).toBeVisible()
    expect(screen.getByText('11.12(목)·18:30·어른 2명')).toBeVisible()
    expect(screen.getByText('11월 8일 오후 2시까지')).toBeVisible()
    expect(container.querySelector('img')).toHaveAttribute('src', '/thumb.jpg')
    expect(
      screen.queryByRole('button', { name: /복사/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText(/입금 전에 문의해 주세요/),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText('결제 안내 발송 후 24시간 이내 입금해 주세요.'),
    ).toBeVisible()
    expect(
      screen.getByText('미입금 시 예약이 자동 취소될 수 있어요.'),
    ).toBeVisible()
    expect(getReservationDetail).toHaveBeenCalledWith(12)

    fireEvent.click(screen.getByRole('button', { name: '문의하기' }))
    expect(open).toHaveBeenCalledWith(
      HASHI_KAKAO_CHANNEL_URL,
      '_blank',
      'noreferrer',
    )
    fireEvent.click(screen.getByRole('button', { name: '홈으로 돌아가기' }))
    expect(screen.getByRole('heading', { name: '홈' })).toBeVisible()
  })

  it.each([
    { ...reservation, reservationStatus: 'CONFIRMED' } as const,
    { ...reservation, paymentDeadline: now },
  ])(
    '입금이 끝났거나 기한이 지나면 알림 진입 상태를 유지한 채 예약 상세로 이동한다',
    async (data) => {
      vi.setSystemTime(new Date(now))
      vi.mocked(getReservationDetail).mockResolvedValue(data)
      renderPage({ fromNotifications: true })

      expect(
        await screen.findByRole('heading', { name: '알림에서 예약 상세' }),
      ).toBeVisible()
      expect(screen.queryByText('4,000원')).not.toBeInTheDocument()
    },
  )

  it('기한이 없는 예약의 0원과 확인할 수 없는 기한을 구분하고 알림으로 돌아간다', async () => {
    vi.mocked(getReservationDetail).mockResolvedValue({
      ...reservation,
      amount: 0,
      paymentDeadline: undefined,
      depositAccount: null,
    })
    renderPage({ fromNotifications: true })

    expect(await screen.findByText('0원')).toBeVisible()
    expect(screen.getAllByText('확인 필요')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: '이전 페이지로 이동' }))
    expect(screen.getByRole('heading', { name: '알림 목록' })).toBeVisible()
  })

  it('열어둔 상태에서 입금 기한이 지나면 기존 상세로 이동한다', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(now))
    vi.mocked(getReservationDetail).mockResolvedValue({
      ...reservation,
      paymentDeadline: '2026-11-08T04:00:05Z',
    })
    renderPage()
    await act(() => vi.advanceTimersByTimeAsync(100))
    expect(screen.getByText('4,000원')).toBeVisible()

    await act(() => vi.advanceTimersByTimeAsync(5000))

    expect(
      screen.getByRole('heading', { name: '기존 예약 상세' }),
    ).toBeVisible()
  })

  it('잘못된 예약 ID로 API를 호출하지 않는다', () => {
    renderPage({ id: 'invalid' })
    expect(getReservationDetail).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('button', { name: '문의하기' }),
    ).not.toBeInTheDocument()
  })
})
