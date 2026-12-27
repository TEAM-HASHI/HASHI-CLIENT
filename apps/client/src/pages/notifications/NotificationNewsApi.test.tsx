import { Fragment, StrictMode } from 'react'
import { getNavigationDocumentId } from '@/shared/navigation/nativeNavigation'
import { NetworkError, TimeoutError } from 'ky'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ToastRegion, toastQueue } from '@hashi/hds-ui'
import {
  act,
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
  useNavigationType,
} from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getNotifications } from '@/features/notification/api/getNotifications'
import { getNotificationUnread } from '@/features/notification/api/getNotificationUnread'
import { readNotification } from '@/features/notification/api/readNotification'
import { getReservationDetail } from '@/features/reservation/api/getReservationDetail'
import { getReviewContext } from '@/features/review/api/getReviewContext'
import { getNotices } from '@/features/notice/api/getNotices'
import { getNoticeDetail } from '@/features/notice/api/getNoticeDetail'
import { saveNotificationHistory } from '@/pages/notifications/utils/notificationHistory'
import { reviewContextQueryKeys } from '@/features/review/queries/reviewContextQueryKeys'
import { useReviewContextQuery } from '@/pages/reviewNew/queries/useReviewContextQuery'
import { reservationDetailQueryKey } from '@/features/reservation/queries/useReservationDetailQuery'
import { NotificationsPage } from '@/pages/notifications/NotificationsPage'
import { HomePage } from '@/pages/home/HomePage'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'
import { HttpStatusError } from '@/shared/api/apiError'
import { notificationQueryKeys } from '@/features/notification/queries/notificationQueryKeys'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import * as nativePushBridge from '@/shared/notifications/nativePush'
import { mockIntersectionObserver } from '@/test/mockIntersectionObserver'

vi.mock('@/features/notification/api/getNotifications', () => ({
  getNotifications: vi.fn(),
}))
vi.mock('@/features/notification/api/getNotificationUnread', () => ({
  getNotificationUnread: vi.fn(),
}))
vi.mock('@/features/notification/api/readNotification', () => ({
  readNotification: vi.fn(),
}))
vi.mock('@/features/notice/api/getNotices', () => ({ getNotices: vi.fn() }))
vi.mock('@/features/notice/api/getNoticeDetail', () => ({
  getNoticeDetail: vi.fn(),
}))
vi.mock('@/features/reservation/api/getReservationDetail', () => ({
  getReservationDetail: vi.fn(),
}))
vi.mock('@/features/review/api/getReviewContext', () => ({
  getReviewContext: vi.fn(),
}))
vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({ startKakaoOAuth: vi.fn() }),
}))
vi.mock('@/features/magazine/api/getMagazineBanners', () => ({
  getMagazineBanners: async () => ({ banners: [] }),
}))
vi.mock('@/pages/home/api/getHotSnsRestaurants', () => ({
  getHotSnsRestaurants: async () => [],
}))

const listApi = vi.mocked(getNotifications)
const unreadApi = vi.mocked(getNotificationUnread)
const readApi = vi.mocked(readNotification)
const serverReadIds = new Set<number>()
const item = (id = 1) => ({
  notificationId: id,
  type: 'RESERVATION_REQUESTED' as const,
  title: `서버 소식 ${id}`,
  body: '발송 당시 본문',
  targetId: 42,
  read: serverReadIds.has(id),
  createdAt: '2026-12-13T12:00:00',
})
const Destination = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const reviewContext = useReviewContextQuery(
    location.pathname.includes('/reviews/new') ? 42 : null,
  )
  return (
    <>
      <h1>{location.pathname}</h1>
      <output aria-label="목적지 검색 조건">{location.search}</output>
      {location.pathname.includes('/reviews/new') ? (
        <p>{reviewContext.data?.reviewable ? '리뷰 가능' : '리뷰 불가'}</p>
      ) : null}
      <button onClick={() => navigate(-1)}>소식으로 돌아가기</button>
    </>
  )
}
const HistoryControls = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const navigationType = useNavigationType()
  return (
    <>
      <output data-testid="notification-location">
        {JSON.stringify({
          search: location.search,
          state: location.state,
          navigationType,
        })}
      </output>
      <button onClick={() => navigate(-1)}>브라우저 뒤로</button>
      <button onClick={() => navigate(1)}>브라우저 앞으로</button>
      <button
        onClick={() => {
          const next = pushEntry('POINT_REWARDED', 'fcm:2', 2)
          void navigate(next, { state: next.state })
        }}
      >
        다른 푸시 열기
      </button>
    </>
  )
}
const mount = (
  entry:
    | string
    | {
        pathname: string
        search: string
        key: string
        state?: unknown
      } = '/notifications',
  strict = false,
) => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
  const Wrapper = strict ? StrictMode : Fragment
  render(
    <Wrapper>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/" element={<HomePage />} />
            <Route path="*" element={<Destination />} />
          </Routes>
          <HistoryControls />
          <ToastRegion />
        </MemoryRouter>
      </QueryClientProvider>
    </Wrapper>,
  )
  return client
}
beforeEach(() => {
  clearAuthSession()
  vi.spyOn(nativePushBridge, 'acknowledgeNativePush')
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'HASHIApp/1 HASHIPush/1',
  )
  vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
  serverReadIds.clear()
  sessionStorage.clear()
  mockIntersectionObserver({ isIntersecting: false })
  vi.mocked(getNotices).mockResolvedValue({
    notices: [],
    hasNext: false,
    nextCursor: null,
  })
  listApi.mockImplementation(async () => ({
    notifications: [item()],
    hasNext: false,
    nextCursor: null,
  }))
  unreadApi.mockResolvedValue({ hasUnread: true })
  vi.mocked(getReservationDetail).mockResolvedValue({
    reservationStatus: 'CONFIRMED',
  })
  readApi.mockImplementation(async (id) => {
    serverReadIds.add(id)
  })
})
afterEach(() => {
  cleanup()
  toastQueue.clear()
  vi.restoreAllMocks()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
  clearAuthSession()
})

describe('news notification API', () => {
  it('requests the member list without reading or fetching each target', async () => {
    startAuthenticatedSession('member', 1)
    mount()
    expect(await screen.findByText('서버 소식 1')).toBeVisible()
    expect(screen.getByText('발송 당시 본문')).toBeVisible()
    expect(readApi).not.toHaveBeenCalled()
    expect(getReservationDetail).not.toHaveBeenCalled()
  })
  it('keeps the guest login screen and makes no private requests', () => {
    mount()
    expect(
      screen.getByRole('button', { name: '카카오로 로그인하기' }),
    ).toBeVisible()
    expect(listApi).not.toHaveBeenCalled()
    expect(unreadApi).not.toHaveBeenCalled()
    expect(readApi).not.toHaveBeenCalled()
  })
  it('reads only the selected item, navigates and preserves its read state on return', async () => {
    startAuthenticatedSession('member', 1)
    mount()
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    expect(
      await screen.findByRole('heading', { name: '/reservations/42' }),
    ).toBeVisible()
    expect(readApi).toHaveBeenCalledWith(1)
    fireEvent.click(screen.getByRole('button', { name: '소식으로 돌아가기' }))
    expect(
      await screen.findByRole('button', { name: '읽음: 서버 소식 1' }),
    ).toBeVisible()
  })
  it.each([
    ['503', new HttpStatusError(503)],
    ['network error', new NetworkError(new Request('https://test.invalid'))],
    ['timeout', new TimeoutError(new Request('https://test.invalid'))],
  ])(
    'opens an accessible reservation after a read %s and keeps it unread on return',
    async (_label, error) => {
      startAuthenticatedSession('member', 1)
      listApi.mockImplementation(async () => ({
        notifications: [{ ...item(), type: 'PAYMENT_REQUESTED' }],
        hasNext: false,
        nextCursor: null,
      }))
      vi.mocked(getReservationDetail).mockResolvedValue({
        reservationStatus: 'CONFIRMED',
      })
      readApi.mockRejectedValueOnce(error)
      mount()
      fireEvent.click(
        await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
      )
      expect(
        await screen.findByRole('heading', { name: '/reservations/42' }),
      ).toBeVisible()
      fireEvent.click(screen.getByRole('button', { name: '소식으로 돌아가기' }))
      const row = await screen.findByRole('button', {
        name: '안 읽음: 서버 소식 1',
      })
      expect(row).toBeEnabled()
      fireEvent.click(row)
      expect(
        await screen.findByRole('heading', { name: '/reservations/42' }),
      ).toBeVisible()
      expect(readApi).toHaveBeenCalledTimes(2)
    },
  )
  it.each([401, 403])(
    'does not navigate after a read authorization error (%i)',
    async (status) => {
      startAuthenticatedSession('member', 1)
      readApi.mockRejectedValueOnce(new HttpStatusError(status))
      mount()
      fireEvent.click(
        await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
      )
      await screen.findByRole('alert')
      await waitFor(() =>
        expect(
          screen.getByRole('button', {
            name: '안 읽음: 서버 소식 1',
          }),
        ).toBeEnabled(),
      )
      expect(
        screen.queryByRole('heading', { name: '/reservations/42' }),
      ).not.toBeInTheDocument()
      expect(getReservationDetail).not.toHaveBeenCalled()
    },
  )
  it('shows the server unread dot on home without fetching the notification list', async () => {
    startAuthenticatedSession('member', 1)
    mount('/')
    expect(await screen.findByLabelText('읽지 않은 소식 알림')).toBeVisible()
    expect(listApi).not.toHaveBeenCalled()
    expect(readApi).not.toHaveBeenCalled()
  })
  it('loads the next numeric cursor and retains the first page on failure', async () => {
    const observer = mockIntersectionObserver()
    startAuthenticatedSession('member', 1)
    listApi
      .mockResolvedValueOnce({
        notifications: [item()],
        hasNext: true,
        nextCursor: 100,
      })
      .mockRejectedValueOnce(new HttpStatusError(503))
      .mockResolvedValue({
        notifications: [item(2)],
        hasNext: false,
        nextCursor: null,
      })
    mount()
    await screen.findByText('서버 소식 1')
    observer.triggerAllIntersects()
    fireEvent.click(
      await screen.findByRole('button', { name: '다시 시도하기' }),
    )
    await screen.findByText('서버 소식 2')
    expect(
      within(screen.getByRole('list', { name: '소식 알림 목록' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(2)
    expect(listApi.mock.calls.map(([cursor]) => cursor)).toEqual([
      null,
      100,
      100,
    ])
  })
  it('clears a previous member list after logout', async () => {
    startAuthenticatedSession('member', 1)
    mount()
    await screen.findByText('서버 소식 1')
    act(() => clearAuthSession())
    expect(
      await screen.findByRole('button', { name: '카카오로 로그인하기' }),
    ).toBeVisible()
    expect(screen.queryByText('서버 소식 1')).not.toBeInTheDocument()
  })
  it('refreshes a previously cached unread status whenever home is reentered', async () => {
    startAuthenticatedSession('member', 1)
    unreadApi.mockResolvedValue({ hasUnread: false })
    mount('/')
    await waitFor(() => expect(unreadApi).toHaveBeenCalledTimes(1))
    expect(
      screen.queryByLabelText('읽지 않은 소식 알림'),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: /알림 보기/ }))
    await screen.findByText('서버 소식 1')
    unreadApi.mockResolvedValue({ hasUnread: true })
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(await screen.findByLabelText('읽지 않은 소식 알림')).toBeVisible()
  })
  it.each([403, 404])(
    'shows the existing 404 view for an inaccessible target (%i) and restores the list on browser back',
    async (status) => {
      startAuthenticatedSession('member', 1)
      listApi.mockImplementation(async () => ({
        notifications: [{ ...item(), type: 'REVIEW_REQUESTED' }],
        hasNext: false,
        nextCursor: null,
      }))
      readApi.mockRejectedValueOnce(new HttpStatusError(503))
      vi.mocked(getReviewContext).mockRejectedValue(new HttpStatusError(status))
      mount()
      fireEvent.click(
        await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
      )
      expect(
        await screen.findByRole('heading', { name: '404 페이지' }),
      ).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: '브라우저 뒤로' }))
      expect(
        await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
      ).toBeVisible()
    },
  )
  it('removes a missing notification without pretending its target was selected', async () => {
    startAuthenticatedSession('member', 1)
    readApi.mockRejectedValueOnce(new HttpStatusError(404))
    mount()
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    expect(await screen.findByText('확인할 수 없는 알림이에요')).toBeVisible()
    expect(await screen.findByText('아직 받은 알림이 없어요')).toBeVisible()
    expect(getReservationDetail).not.toHaveBeenCalled()
  })
  it.each([
    'RESERVATION_CANCELED_BY_USER',
    'RESERVATION_CANCELED_BY_RESTAURANT',
    'RESERVATION_PAYMENT_EXPIRED',
  ] as const)(
    'opens the canceled reservation list for %s and restores read state on back',
    async (type) => {
      startAuthenticatedSession('member', 1)
      listApi.mockImplementation(async () => ({
        notifications: [{ ...item(), type, targetId: null }],
        hasNext: false,
        nextCursor: null,
      }))
      mount()
      fireEvent.click(
        await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
      )
      expect(
        await screen.findByRole('heading', { name: '/my-reservations' }),
      ).toBeVisible()
      expect(screen.getByLabelText('목적지 검색 조건')).toHaveTextContent(
        '?status=CANCELED',
      )
      expect(getReservationDetail).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: '소식으로 돌아가기' }))
      expect(
        await screen.findByRole('button', { name: '읽음: 서버 소식 1' }),
      ).toBeVisible()
    },
  )
  it.each([42, null])(
    'opens My Page for a points refund with target ID %s',
    async (targetId) => {
      startAuthenticatedSession('member', 1)
      listApi.mockResolvedValue({
        notifications: [
          {
            ...item(),
            type: 'REFUND_COMPLETED',
            title: '사용한 포인트가 반환됐어요',
            targetId,
          },
        ],
        hasNext: false,
        nextCursor: null,
      })
      mount()
      fireEvent.click(
        await screen.findByRole('button', {
          name: '안 읽음: 사용한 포인트가 반환됐어요',
        }),
      )
      expect(
        await screen.findByRole('heading', { name: '/mypage' }),
      ).toBeVisible()
      expect(readApi).toHaveBeenCalledExactlyOnceWith(1)
      expect(getReservationDetail).not.toHaveBeenCalled()
    },
  )
  it.each([
    ['RESERVATION_REQUESTED', 'CANCELED'],
    ['PAYMENT_REQUESTED', 'CANCELED'],
    ['REFUND_COMPLETED', 'CANCELED'],
    ['REVIEW_REQUESTED', 'CANCELED'],
    ['RESERVATION_REQUESTED', 'FAILED'],
    ['RESERVATION_CONTACTING', 'FAILED'],
  ] as const)(
    'opens canceled reservations for earlier %s news when the reservation is %s',
    async (type, reservationStatus) => {
      startAuthenticatedSession('member', 1)
      listApi.mockResolvedValue({
        notifications: [{ ...item(), type }],
        hasNext: false,
        nextCursor: null,
      })
      vi.mocked(getReservationDetail).mockResolvedValue({
        reservationStatus,
      })
      mount()
      fireEvent.click(
        await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
      )
      expect(
        await screen.findByRole('heading', { name: '/my-reservations' }),
      ).toBeVisible()
      expect(screen.getByLabelText('목적지 검색 조건')).toHaveTextContent(
        '?status=CANCELED',
      )
      expect(getReservationDetail).toHaveBeenCalledExactlyOnceWith(42)
      expect(getReviewContext).not.toHaveBeenCalled()
    },
  )
  it.each(['PAYMENT_REQUESTED', 'PAYMENT_DEADLINE_REMINDER'] as const)(
    'opens the payment URL for %s only while payment is pending before the deadline',
    async (type) => {
      startAuthenticatedSession('member', 1)
      listApi.mockImplementation(async () => ({
        notifications: [{ ...item(), type }],
        hasNext: false,
        nextCursor: null,
      }))
      vi.mocked(getReservationDetail).mockResolvedValue({
        reservationStatus: 'AWAITING_PAYMENT',
        paymentDeadline: '2099-12-15T12:00:00+09:00',
      })
      mount()
      fireEvent.click(
        await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
      )
      expect(
        await screen.findByRole('heading', {
          name: '/reservations/42/payment',
        }),
      ).toBeVisible()
      expect(getReservationDetail).toHaveBeenCalledWith(42)
    },
  )
  it.each([
    ['ALTERNATIVE_RESERVATION_FAILED', '/reservations/42/failure'],
    ['RESERVATION_UNAVAILABLE', '/reservations/42/alternatives'],
    ['REFUND_COMPLETED', '/reservations/42'],
  ] as const)(
    'opens the destination for %s after API selection',
    async (type, path) => {
      startAuthenticatedSession('member', 1)
      listApi.mockImplementation(async () => ({
        notifications: [{ ...item(), type }],
        hasNext: false,
        nextCursor: null,
      }))
      mount()
      fireEvent.click(
        await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
      )
      expect(await screen.findByRole('heading', { name: path })).toBeVisible()
      fireEvent.click(screen.getByRole('button', { name: '소식으로 돌아가기' }))
      expect(
        await screen.findByRole('button', { name: '읽음: 서버 소식 1' }),
      ).toBeVisible()
    },
  )
  it('checks current payment state only when the payment notification is selected', async () => {
    startAuthenticatedSession('member', 1)
    listApi.mockImplementation(async () => ({
      notifications: [{ ...item(), type: 'PAYMENT_REQUESTED' }],
      hasNext: false,
      nextCursor: null,
    }))
    vi.mocked(getReservationDetail).mockResolvedValue({
      reservationStatus: 'CONFIRMED',
    })
    mount()
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    expect(
      await screen.findByRole('heading', { name: '/reservations/42' }),
    ).toBeVisible()
    expect(getReservationDetail).toHaveBeenCalledWith(42)
  })
  it('opens the current review restaurant when eligible and reservation detail when already reviewed', async () => {
    startAuthenticatedSession('member', 1)
    listApi.mockImplementation(async () => ({
      notifications: [{ ...item(), type: 'REVIEW_REQUESTED' }],
      hasNext: false,
      nextCursor: null,
    }))
    vi.mocked(getReviewContext)
      .mockResolvedValueOnce({ reviewable: true, restaurantId: 7 })
      .mockResolvedValue({
        reviewable: false,
        reviewUnavailableReason: 'ALREADY_REVIEWED',
        restaurantId: 7,
      })
    mount()
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    expect(
      await screen.findByRole('heading', {
        name: '/restaurants/7/reviews/new',
      }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '소식으로 돌아가기' }))
    fireEvent.click(
      await screen.findByRole('button', { name: '읽음: 서버 소식 1' }),
    )
    expect(
      await screen.findByRole('heading', { name: '/reservations/42' }),
    ).toBeVisible()
    expect(readApi).toHaveBeenCalledTimes(1)
  })
  it('does not double-submit or navigate after the user logs out during selection', async () => {
    startAuthenticatedSession('member', 1)
    let finish!: () => void
    readApi.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    mount()
    const row = await screen.findByRole('button', {
      name: '안 읽음: 서버 소식 1',
    })
    fireEvent.click(row)
    fireEvent.click(row)
    await waitFor(() => expect(readApi).toHaveBeenCalledTimes(1))
    expect(row).toBeDisabled()
    act(() => clearAuthSession())
    await act(async () => finish())
    expect(
      screen.getByRole('button', { name: '카카오로 로그인하기' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: '/reservations/42' }),
    ).not.toBeInTheDocument()
  })
  it.each(['success', 'failure'] as const)(
    'releases a canceled selection after read %s and returning to the same news history entry',
    async (result) => {
      startAuthenticatedSession('member', 1)
      vi.mocked(getNotices).mockResolvedValue({
        notices: [
          {
            noticeId: 1,
            type: 'NOTICE',
            title: '공지 하나',
            lastModifiedAt: '2026-12-14T12:00:00',
            read: false,
          },
        ],
        hasNext: false,
        nextCursor: null,
      })
      vi.mocked(getNoticeDetail).mockResolvedValue({
        noticeId: 1,
        type: 'NOTICE',
        title: '공지 하나',
        status: 'PUBLISHED',
        publishedAt: '2026-12-14T12:00:00',
        lastModifiedAt: '2026-12-14T12:00:00',
        body: [
          {
            type: 'PARAGRAPH',
            items: [[{ text: '공지 본문', bold: false, href: null }]],
          },
        ],
        images: [],
      })
      let finish!: () => void
      readApi.mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            finish = () => {
              if (result === 'failure') reject(new HttpStatusError(503))
              else {
                serverReadIds.add(1)
                resolve()
              }
            }
          }),
      )
      mount('/notifications?tab=notice')
      fireEvent.click(await screen.findByRole('button', { name: /공지 하나/ }))
      await screen.findByText('공지 본문')
      fireEvent.click(screen.getByRole('button', { name: '브라우저 뒤로' }))
      fireEvent.click(await screen.findByRole('tab', { name: '소식 알림' }))
      fireEvent.click(
        await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
      )
      await waitFor(() => expect(readApi).toHaveBeenCalledTimes(1))
      fireEvent.click(screen.getByRole('button', { name: '브라우저 앞으로' }))
      await screen.findByText('공지 본문')
      await act(async () => finish())
      expect(screen.getByText('공지 본문')).toBeVisible()
      fireEvent.click(screen.getByRole('button', { name: '브라우저 뒤로' }))
      const row = await screen.findByRole('button', {
        name: `${result === 'success' ? '읽음' : '안 읽음'}: 서버 소식 1`,
      })
      await waitFor(() => expect(row).toBeEnabled())
      fireEvent.click(row)
      expect(
        await screen.findByRole('heading', { name: '/reservations/42' }),
      ).toBeVisible()
      expect(readApi).toHaveBeenCalledTimes(result === 'success' ? 1 : 2)
    },
  )
  it('keeps a newer selection locked when the canceled read finishes', async () => {
    startAuthenticatedSession('member', 1)
    const finishes: Array<() => void> = []
    readApi.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishes.push(() => {
            serverReadIds.add(1)
            resolve()
          })
        }),
    )
    mount()
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    await waitFor(() => expect(readApi).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
    fireEvent.click(screen.getByRole('tab', { name: '소식 알림' }))
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    await waitFor(() => expect(readApi).toHaveBeenCalledTimes(2))
    await act(async () => finishes[0]())
    const row = await screen.findByRole('button', { name: '읽음: 서버 소식 1' })
    expect(row).toBeDisabled()
    fireEvent.click(row)
    expect(readApi).toHaveBeenCalledTimes(2)
    expect(
      screen.queryByRole('heading', { name: '/reservations/42' }),
    ).not.toBeInTheDocument()
    await act(async () => finishes[1]())
    expect(
      await screen.findByRole('heading', { name: '/reservations/42' }),
    ).toBeVisible()
  })
  it('restores loaded pages and scroll even when the query cache expired while away', async () => {
    startAuthenticatedSession('member', 1)
    const observer = mockIntersectionObserver()
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    listApi.mockImplementation(async (cursor) => ({
      notifications: Array.from({ length: 10 }, (_, i) =>
        item(i + 1 + (cursor ? 10 : 0)),
      ),
      hasNext: cursor === null,
      nextCursor: cursor === null ? 100 : null,
    }))
    const client = mount()
    await screen.findByText('서버 소식 1')
    observer.triggerAllIntersects()
    await screen.findByText('서버 소식 20')
    vi.stubGlobal('scrollY', 800)
    fireEvent.scroll(window)
    fireEvent.click(
      screen.getByRole('button', { name: '안 읽음: 서버 소식 11' }),
    )
    await screen.findByRole('heading', { name: '/reservations/42' })
    client.removeQueries({ queryKey: notificationQueryKeys.all })
    listApi.mockClear()
    scrollTo.mockClear()
    fireEvent.click(screen.getByRole('button', { name: '소식으로 돌아가기' }))
    await screen.findByText('서버 소식 20')
    await waitFor(() =>
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 800, behavior: 'auto' }),
    )
    expect(listApi.mock.calls.map(([cursor]) => cursor)).toEqual([null, 100])
  })
  it('keeps a successful read when a previously started list response arrives late', async () => {
    startAuthenticatedSession('member', 1)
    const client = mount()
    await screen.findByText('서버 소식 1')
    let finish!: (value: Awaited<ReturnType<typeof getNotifications>>) => void
    const stalePage = {
      notifications: [item()],
      hasNext: false,
      nextCursor: null,
    }
    listApi.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const key = notificationQueryKeys.list(getAuthSessionVersion())
    void client.refetchQueries({ queryKey: key, exact: true })
    await waitFor(() => expect(listApi).toHaveBeenCalledTimes(2))
    fireEvent.click(
      screen.getByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    await screen.findByRole('heading', { name: '/reservations/42' })
    await act(async () => finish(stalePage))
    expect(
      client.getQueryData<{
        pages: Array<{ notifications: Array<{ read: boolean }> }>
      }>(key)?.pages[0].notifications[0].read,
    ).toBe(true)
  })
  it('preserves the restoration scroll through tab changes after a restore request fails', async () => {
    startAuthenticatedSession('member', 1)
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    saveNotificationHistory({
      entryKey: 'restore-news',
      sessionVersion: getAuthSessionVersion(),
      isMember: true,
      news: { visibleCount: 30 },
      newsScroll: 1500,
      noticeScroll: 0,
      noticeVisibleCount: 10,
    })
    let failed = false
    listApi.mockImplementation(async (cursor) => {
      if (cursor === 100 && !failed) {
        failed = true
        throw new HttpStatusError(503)
      }
      const page = cursor === null ? 1 : cursor === 100 ? 2 : 3
      return {
        notifications: Array.from({ length: 10 }, (_, i) =>
          item((page - 1) * 10 + i + 1),
        ),
        hasNext: page < 3,
        nextCursor: page === 1 ? 100 : page === 2 ? 200 : null,
      }
    })
    mount({ pathname: '/notifications', search: '', key: 'restore-news' })
    await screen.findByRole('button', { name: '다시 시도하기' })
    expect(scrollTo).not.toHaveBeenCalledWith({ top: 1500, behavior: 'auto' })
    fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
    fireEvent.click(screen.getByRole('tab', { name: '소식 알림' }))
    await screen.findByText('서버 소식 30')
    await waitFor(() =>
      expect(scrollTo).toHaveBeenLastCalledWith({
        top: 1500,
        behavior: 'auto',
      }),
    )
  })
  it.each(['pending', 'success', 'error'] as const)(
    'preserves notice scroll across a collapsed news view (%s)',
    async (newsStatus) => {
      startAuthenticatedSession('member', 1)
      let finishNews!: (
        value: Awaited<ReturnType<typeof getNotifications>>,
      ) => void
      let failNews!: (error: Error) => void
      listApi.mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            finishNews = resolve
            failNews = reject
          }),
      )
      vi.mocked(getNotices).mockResolvedValue({
        notices: Array.from({ length: 10 }, (_, i) => ({
          noticeId: i + 1,
          type: 'NOTICE',
          title: `서버 공지 ${i + 1}`,
          lastModifiedAt: '2026-12-13T12:00:00',
          read: false,
        })),
        hasNext: false,
        nextCursor: null,
      })
      let scrollY = 0
      // jsdom has no layout: model the browser clamping a short loading view.
      vi.stubGlobal('scrollY', 0)
      Object.defineProperty(window, 'scrollY', {
        configurable: true,
        get: () => {
          if (!screen.queryByRole('list', { name: '서비스 공지 목록' }))
            scrollY = 0
          return scrollY
        },
      })
      vi.stubGlobal(
        'scrollTo',
        vi.fn(({ top }: ScrollToOptions) => {
          scrollY = top ?? scrollY
        }),
      )
      mount('/notifications?tab=notice')
      await screen.findByText('서버 공지 1')
      scrollY = 250
      fireEvent.scroll(window)
      fireEvent.click(screen.getByRole('tab', { name: '소식 알림' }))
      await screen.findByText('알림을 불러오고 있어요.')
      fireEvent.scroll(window)
      expect(
        JSON.parse(
          sessionStorage.getItem('hashi:notification-publishing-history')!,
        ).at(-1).noticeScroll,
      ).toBe(250)
      if (newsStatus === 'success') {
        await act(async () =>
          finishNews({
            notifications: [item()],
            hasNext: false,
            nextCursor: null,
          }),
        )
        await screen.findByText('서버 소식 1')
      } else if (newsStatus === 'error') {
        await act(async () => failNews(new HttpStatusError(503)))
        await screen.findByRole('button', { name: '다시 시도하기' })
      }
      fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
      await screen.findByText('서버 공지 1')
      expect(window.scrollY).toBe(250)
    },
  )
  it('refreshes the home dot after a selected read without guessing from the displayed page', async () => {
    startAuthenticatedSession('member', 1)
    mount('/')
    await screen.findByLabelText('읽지 않은 소식 알림')
    fireEvent.click(screen.getByRole('link', { name: /알림 보기/ }))
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    await screen.findByRole('heading', { name: '/reservations/42' })
    expect(unreadApi.mock.calls.length).toBeGreaterThanOrEqual(2)
    fireEvent.click(screen.getByRole('button', { name: '소식으로 돌아가기' }))
    await screen.findByText('서버 소식 1')
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(await screen.findByLabelText('읽지 않은 소식 알림')).toBeVisible()
  })
  it.each([false, true])(
    'renders exactly the server-controlled badge with hasUnread=%s',
    async (hasUnread) => {
      startAuthenticatedSession('member', 1)
      unreadApi.mockResolvedValue({ hasUnread })
      mount('/')
      await waitFor(() => expect(unreadApi).toHaveBeenCalledTimes(1))
      if (hasUnread) await screen.findByLabelText('읽지 않은 소식 알림')
      const bell = screen.getByRole('link', { name: /알림 보기/ })
      expect(bell.querySelectorAll('circle, .bg-error')).toHaveLength(
        hasUnread ? 1 : 0,
      )
    },
  )
  it('hands fresh review eligibility to the destination even if its old context is cached', async () => {
    startAuthenticatedSession('member', 1)
    listApi.mockResolvedValue({
      notifications: [{ ...item(), type: 'REVIEW_REQUESTED' }],
      nextCursor: null,
      hasNext: false,
    })
    vi.mocked(getReviewContext).mockResolvedValue({
      reviewable: true,
      restaurantId: 7,
    })
    const client = mount()
    client.setQueryData(reviewContextQueryKeys.context(42), {
      reviewable: false,
      restaurantId: 7,
    })
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    expect(await screen.findByText('리뷰 가능')).toBeVisible()
  })
  it('hands the freshly resolved reservation status to the reservation destination cache', async () => {
    startAuthenticatedSession('member', 1)
    listApi.mockResolvedValue({
      notifications: [{ ...item(), type: 'PAYMENT_REQUESTED' }],
      nextCursor: null,
      hasNext: false,
    })
    vi.mocked(getReservationDetail).mockResolvedValue({
      reservationStatus: 'CONFIRMED',
    })
    const client = mount()
    client.setQueryData(reservationDetailQueryKey(42), {
      reservationStatus: 'AWAITING_PAYMENT',
    })
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    await screen.findByRole('heading', { name: '/reservations/42' })
    expect(
      client.getQueryData<{ reservationStatus: string }>(
        reservationDetailQueryKey(42),
      )?.reservationStatus,
    ).toBe('CONFIRMED')
  })
  it('prevents an older destination query from overwriting freshly resolved eligibility', async () => {
    startAuthenticatedSession('member', 1)
    listApi.mockResolvedValue({
      notifications: [{ ...item(), type: 'REVIEW_REQUESTED' }],
      nextCursor: null,
      hasNext: false,
    })
    vi.mocked(getReviewContext).mockResolvedValue({
      reviewable: true,
      restaurantId: 7,
    })
    const client = mount()
    let finish!: (value: { reviewable: boolean; restaurantId: number }) => void
    const previousFetch = client
      .fetchQuery({
        queryKey: reviewContextQueryKeys.context(42),
        queryFn: () =>
          new Promise((resolve) => {
            finish = resolve
          }),
      })
      .catch(() => undefined)
    fireEvent.click(
      await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
    )
    expect(await screen.findByText('리뷰 가능')).toBeVisible()
    await act(async () => {
      finish({ reviewable: false, restaurantId: 7 })
      await previousFetch
    })
    expect(
      client.getQueryData<{ reviewable: boolean }>(
        reviewContextQueryKeys.context(42),
      )?.reviewable,
    ).toBe(true)
    expect(screen.getByText('리뷰 가능')).toBeVisible()
  })
})

const pushEntry = (
  type = 'RESERVATION_REQUESTED',
  deliveryId = 'fcm:1',
  notificationId = 1,
  metadata: { targetId?: number | null; pointRefund?: true } = {},
) => {
  const nativePush = {
    channel: 'hashi:push:v1',
    documentId: getNavigationDocumentId(),
    kind: 'opened',
    deliveryId,
    target: { notificationId, type, targetId: 42, ...metadata },
  }
  const dispose = nativePushBridge.connectNativePush(() => undefined)
  window.dispatchEvent(new CustomEvent('hashi:push:v1', { detail: nativePush }))
  dispose()
  return {
    pathname: '/notifications',
    search: '',
    key: deliveryId,
    state: { nativePushSessionVersion: getAuthSessionVersion(), nativePush },
  }
}
it('푸시 클릭을 읽고 목적지로 이동한 뒤 복귀해도 다시 자동 선택하지 않는다', async () => {
  startAuthenticatedSession('member', 1)
  mount(pushEntry())
  expect(
    await screen.findByRole('heading', { name: '/reservations/42' }),
  ).toBeVisible()
  expect(readApi).toHaveBeenCalledWith(1)
  expect(nativePushBridge.acknowledgeNativePush).toHaveBeenCalledWith('fcm:1')
  fireEvent.click(screen.getByRole('button', { name: '소식으로 돌아가기' }))
  expect(
    await screen.findByRole('button', { name: '읽음: 서버 소식 1' }),
  ).toBeVisible()
  expect(readApi).toHaveBeenCalledTimes(1)
})
it.each([
  ['503', new HttpStatusError(503)],
  ['network', new NetworkError(new Request('https://test.invalid'))],
  ['timeout', new TimeoutError(new Request('https://test.invalid'))],
])(
  '푸시 읽음 %s 실패는 ACK 없이 재시도하고 성공 후에만 목적지로 이동한다',
  async (_label, error) => {
    startAuthenticatedSession('member', 1)
    readApi.mockRejectedValueOnce(error)
    mount(pushEntry())
    const retry = await screen.findByRole('button', { name: '다시 시도하기' })
    expect(nativePushBridge.acknowledgeNativePush).not.toHaveBeenCalled()
    expect(getReservationDetail).not.toHaveBeenCalled()
    fireEvent.click(retry)
    expect(
      await screen.findByRole('heading', { name: '/reservations/42' }),
    ).toBeVisible()
    expect(readApi).toHaveBeenCalledTimes(2)
    expect(nativePushBridge.acknowledgeNativePush).toHaveBeenCalledOnce()
  },
)
it('푸시 선택 실패에서 소식 알림 보기를 누르면 목록으로 돌아가고 클릭을 완료한다', async () => {
  startAuthenticatedSession('member', 1)
  readApi.mockRejectedValueOnce(new HttpStatusError(503))
  mount(pushEntry())
  const dismiss = await screen.findByRole('button', { name: '소식 알림 보기' })
  expect(nativePushBridge.acknowledgeNativePush).not.toHaveBeenCalled()
  fireEvent.click(dismiss)
  expect(
    await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
  ).toBeVisible()
  expect(
    nativePushBridge.acknowledgeNativePush,
  ).toHaveBeenCalledExactlyOnceWith('fcm:1')
  expect(nativePushBridge.isCurrentNativePushDelivery('fcm:1')).toBe(false)
  expect(readApi).toHaveBeenCalledOnce()
})

it.each([
  ['REFUND_COMPLETED', { pointRefund: true, targetId: null }, '/mypage', ''],
  [
    'RESERVATION_CANCELED_BY_USER',
    { targetId: null },
    '/my-reservations',
    '?status=CANCELED',
  ],
] as const)(
  '푸시 %s는 예약 ID 없이도 목적지로 이동한다',
  async (type, metadata, pathname, search) => {
    startAuthenticatedSession('member', 1)
    mount(pushEntry(type, 'fcm:1', 1, metadata))
    expect(await screen.findByRole('heading', { name: pathname })).toBeVisible()
    expect(screen.getByLabelText('목적지 검색 조건').textContent).toBe(search)
    expect(getReservationDetail).not.toHaveBeenCalled()
    expect(
      nativePushBridge.acknowledgeNativePush,
    ).toHaveBeenCalledExactlyOnceWith('fcm:1')
  },
)
it('푸시 선택 실패에서 서비스 공지 탭 한 번으로 URL과 클릭 의도를 함께 교체한다', async () => {
  startAuthenticatedSession('member', 1)
  readApi.mockRejectedValueOnce(new HttpStatusError(503))
  mount(pushEntry())
  await screen.findByRole('button', { name: '소식 알림 보기' })
  fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
  expect(await screen.findByText('등록된 공지사항이 없어요.')).toBeVisible()
  expect(screen.getByRole('tab', { name: '서비스 공지' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  expect(
    JSON.parse(screen.getByTestId('notification-location').textContent!),
  ).toEqual({ search: '?tab=notice', state: {}, navigationType: 'REPLACE' })
  expect(
    nativePushBridge.acknowledgeNativePush,
  ).toHaveBeenCalledExactlyOnceWith('fcm:1')
  expect(nativePushBridge.isCurrentNativePushDelivery('fcm:1')).toBe(false)
  expect(readApi).toHaveBeenCalledOnce()
})
it('비회원 history에 남은 푸시 의도는 보호 API를 호출하지 않는다', () => {
  mount(pushEntry())
  expect(
    screen.getByRole('button', { name: '카카오로 로그인하기' }),
  ).toBeVisible()
  expect(readApi).not.toHaveBeenCalled()
  expect(nativePushBridge.acknowledgeNativePush).not.toHaveBeenCalled()
})

it('StrictMode에서도 실제 읽음 요청 하나로 푸시 목적지를 연다', async () => {
  startAuthenticatedSession('member', 1)
  mount(pushEntry(), true)
  expect(
    await screen.findByRole('heading', { name: '/reservations/42' }),
  ).toBeVisible()
  expect(readApi).toHaveBeenCalledTimes(1)
})
it('다른 세션에서 남긴 history의 클릭 의도를 다시 읽지 않는다', async () => {
  startAuthenticatedSession('member-a', 1)
  const previous = pushEntry()
  clearAuthSession()
  startAuthenticatedSession('member-b', 2)
  mount(previous)
  expect(
    await screen.findByRole('button', { name: '안 읽음: 서버 소식 1' }),
  ).toBeVisible()
  expect(readApi).not.toHaveBeenCalled()
  expect(nativePushBridge.acknowledgeNativePush).not.toHaveBeenCalled()
})

it('새 푸시를 처리한 뒤 뒤로가기로 이전 실패 클릭을 재실행하지 않는다', async () => {
  startAuthenticatedSession('member', 1)
  readApi.mockRejectedValueOnce(new HttpStatusError(503))
  mount(pushEntry())
  expect(
    await screen.findByRole('button', { name: '다시 시도하기' }),
  ).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: '다른 푸시 열기' }))
  expect(await screen.findByRole('heading', { name: '/mypage' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: '브라우저 뒤로' }))
  expect(await screen.findByText('서버 소식 1')).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: '브라우저 뒤로' }))
  expect(await screen.findByText('서버 소식 1')).toBeVisible()
  expect(readApi).toHaveBeenCalledTimes(2)
  expect(readApi.mock.calls.map(([id]) => id)).toEqual([1, 2])
})

it('삭제된 푸시 읽음 404는 안내 후 ACK하고 소식 목록으로 돌아간다', async () => {
  startAuthenticatedSession('member', 1)
  readApi.mockRejectedValueOnce(new HttpStatusError(404))
  mount(pushEntry())
  expect(await screen.findByText('확인할 수 없는 알림이에요')).toBeVisible()
  await waitFor(() =>
    expect(nativePushBridge.acknowledgeNativePush).toHaveBeenCalledWith(
      'fcm:1',
    ),
  )
  expect(await screen.findByText('아직 받은 알림이 없어요')).toBeVisible()
  expect(
    screen.queryByRole('button', { name: '다시 시도하기' }),
  ).not.toBeInTheDocument()
  expect(getReservationDetail).not.toHaveBeenCalled()
})

it.each([
  ['ALTERNATIVE_RESERVATION_FAILED', '/reservations/42/failure'],
  ['RESERVATION_UNAVAILABLE', '/reservations/42/alternatives'],
  ['REFUND_COMPLETED', '/reservations/42'],
])('푸시 %s도 목록과 같은 목적지 %s로 이동한다', async (type, pathname) => {
  startAuthenticatedSession('member', 1)
  mount(pushEntry(type))
  expect(await screen.findByRole('heading', { name: pathname })).toBeVisible()
  expect(readApi).toHaveBeenCalledExactlyOnceWith(1)
  expect(
    nativePushBridge.acknowledgeNativePush,
  ).toHaveBeenCalledExactlyOnceWith('fcm:1')
})
