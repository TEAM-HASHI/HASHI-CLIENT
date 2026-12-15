vi.mock('@/features/notification/api/getNotificationUnread', () => ({
  getNotificationUnread: vi.fn(),
}))
vi.mock('@/features/notification/api/getNotifications', () => ({
  getNotifications: vi.fn(),
}))
vi.mock('@/features/notification/api/readNotification', () => ({
  readNotification: vi.fn(),
}))
vi.mock('@/features/reservation/api/getReservationDetail', () => ({
  getReservationDetail: vi.fn(),
}))
vi.mock('@/features/review/api/getReviewContext', () => ({
  getReviewContext: vi.fn(),
}))
import { StrictMode } from 'react'
import { saveNotificationHistory } from '@/pages/notifications/utils/notificationHistory'
import userEvent from '@testing-library/user-event'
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
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getNotices } from '@/features/notice/api/getNotices'
import { getNoticeDetail } from '@/features/notice/api/getNoticeDetail'
import type { NoticeSummary, NoticeDetail } from '@/features/notice/types'
import { NotificationsPage } from '@/pages/notifications/NotificationsPage'
import {
  clearAuthSession,
  getAuthSessionStatus,
  getAuthSessionVersion,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'
import { noticeQueryKeys } from '@/features/notice/noticeQueryKeys'
import { HttpStatusError } from '@/shared/api/apiError'
import { mockIntersectionObserver } from '@/test/mockIntersectionObserver'
import * as nativePushBridge from '@/shared/notifications/nativePush'
import { getNavigationDocumentId } from '@/shared/navigation/nativeNavigation'
import { readNotification } from '@/features/notification/api/readNotification'

vi.mock('@/features/notification/api/readNotification', () => ({
  readNotification: vi.fn(),
}))

vi.mock('@/features/notice/api/getNotices', () => ({ getNotices: vi.fn() }))
vi.mock('@/features/notice/api/getNoticeDetail', () => ({
  getNoticeDetail: vi.fn(),
}))
vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({ startKakaoOAuth: vi.fn() }),
}))

const listApi = vi.mocked(getNotices)
const detailApi = vi.mocked(getNoticeDetail)
const createDeferred = <T,>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((onResolve) => {
    resolve = onResolve
  })
  return { promise, resolve }
}
const readIds = new Set<number>()
const summary = (
  id: number,
  type: NoticeSummary['type'] = 'NOTICE',
): NoticeSummary => ({
  noticeId: id,
  type,
  title: `서버 공지 ${id}`,
  lastModifiedAt: '2026-12-13T12:00:00',
  read: getAuthSessionStatus() === 'authenticated' && readIds.has(id),
})
const detail = (id: number): NoticeDetail => ({
  ...summary(id),
  status: 'PUBLISHED',
  publishedAt: '2026-12-01T12:00:00',
  body: [
    {
      type: 'PARAGRAPH',
      items: [[{ text: '실제 API 본문', bold: false, href: null }]],
    },
  ],
  images: [],
})
const rows = () =>
  within(screen.getByRole('list', { name: '서비스 공지 목록' })).getAllByRole(
    'listitem',
  )
const row = (id = 1) =>
  screen.getByRole('button', { name: new RegExp(`서버 공지 ${id}\\b`) })
const History = () => {
  const navigate = useNavigate()
  return (
    <>
      <button onClick={() => navigate(-1)}>브라우저 뒤로</button>
      <button onClick={() => navigate(1)}>브라우저 앞으로</button>
      <button onClick={() => navigate('/away')}>다른 화면</button>
      <button
        onClick={() => {
          const entry = noticePushEntry(43, 'service-43')
          navigate(entry, { state: entry.state })
        }}
      >
        다른 공지 푸시
      </button>
      <button
        onClick={() => {
          const entry = noticePushEntry(42, 'service-42-new')
          navigate(entry, { state: entry.state })
        }}
      >
        같은 공지 새 푸시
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
      } = '/notifications?tab=notice',
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  }),
  strict = false,
) => {
  const content = (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="*" element={<h1>다른 화면 도착</h1>} />
        </Routes>
        <History />
        <ToastRegion />
      </MemoryRouter>
    </QueryClientProvider>
  )
  const view = render(strict ? <StrictMode>{content}</StrictMode> : content)
  return { ...view, client }
}

beforeEach(() => {
  clearAuthSession()
  sessionStorage.clear()
  readIds.clear()
  mockIntersectionObserver({ isIntersecting: false })
  listApi.mockImplementation(async ({ cursor }) => ({
    notices: cursor ? [summary(2)] : [summary(1)],
    nextCursor: null,
    hasNext: false,
  }))
  detailApi.mockImplementation(async (id) => {
    if (getAuthSessionStatus() === 'authenticated') readIds.add(id)
    return detail(id)
  })
})
afterEach(() => {
  cleanup()
  toastQueue.clear()
  vi.resetAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  clearAuthSession()
})

const noticePushEntry = (id = 42, deliveryId = 'service-42') => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'HASHIApp/1 HASHIPush/1',
  )
  vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
  const nativePush = {
    channel: 'hashi:push:v1',
    documentId: getNavigationDocumentId(),
    kind: 'opened',
    deliveryId,
    target: { type: 'SERVICE_NOTICE', targetId: id },
  }
  const stop = nativePushBridge.connectNativePush(() => undefined)
  window.dispatchEvent(new CustomEvent('hashi:push:v1', { detail: nativePush }))
  stop()
  return {
    pathname: '/notifications',
    search: `?tab=notice&notice=${id}`,
    key: deliveryId,
    state: { nativePush, nativePushSessionVersion: getAuthSessionVersion() },
  }
}

it.each([false, true])(
  '공지 푸시는 회원 여부 %s와 무관하게 상세 성공 후에만 ACK한다',
  async (member) => {
    if (member) startAuthenticatedSession('member', 1)
    const response = createDeferred<NoticeDetail>()
    detailApi.mockReturnValueOnce(response.promise)
    const acknowledge = vi.spyOn(nativePushBridge, 'acknowledgeNativePush')
    mount(noticePushEntry())
    await waitFor(() =>
      expect(detailApi).toHaveBeenCalledWith(42, expect.any(AbortSignal)),
    )
    expect(acknowledge).not.toHaveBeenCalled()
    response.resolve(detail(42))
    expect(await screen.findByText('실제 API 본문')).toBeVisible()
    await waitFor(() =>
      expect(acknowledge).toHaveBeenCalledExactlyOnceWith('service-42'),
    )
    expect(readNotification).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('button', { name: '카카오로 로그인하기' }),
    ).not.toBeInTheDocument()
  },
)

it('공지 푸시 조회 실패는 ACK하지 않고 상세 재시도가 성공하면 완료한다', async () => {
  detailApi.mockRejectedValueOnce(new HttpStatusError(503))
  const acknowledge = vi.spyOn(nativePushBridge, 'acknowledgeNativePush')
  mount(noticePushEntry())
  const retry = await screen.findByRole('button', { name: '다시 시도하기' })
  expect(acknowledge).not.toHaveBeenCalled()
  fireEvent.click(retry)
  expect(await screen.findByText('실제 API 본문')).toBeVisible()
  await waitFor(() =>
    expect(acknowledge).toHaveBeenCalledExactlyOnceWith('service-42'),
  )
  expect(readNotification).not.toHaveBeenCalled()
})

it('삭제된 공지 푸시는 공지 목록으로 복귀하며 보류 클릭을 완료한다', async () => {
  detailApi.mockRejectedValueOnce(new HttpStatusError(404))
  const acknowledge = vi.spyOn(nativePushBridge, 'acknowledgeNativePush')
  mount(noticePushEntry())
  expect(await screen.findByText('확인할 수 없는 공지예요')).toBeVisible()
  expect(await screen.findByText('서버 공지 1')).toBeVisible()
  expect(acknowledge).toHaveBeenCalledExactlyOnceWith('service-42')
})

it('공지 조회 중 떠나거나 새 클릭이 대체하면 늦은 성공을 ACK하지 않는다', async () => {
  const response = createDeferred<NoticeDetail>()
  detailApi.mockReturnValueOnce(response.promise)
  const acknowledge = vi.spyOn(nativePushBridge, 'acknowledgeNativePush')
  const view = mount(noticePushEntry())
  await waitFor(() => expect(detailApi).toHaveBeenCalledOnce())
  noticePushEntry(43, 'service-43')
  response.resolve(detail(42))
  await response.promise
  await act(async () => {})
  expect(acknowledge).not.toHaveBeenCalled()
  view.unmount()
})

it('공지 조회 실패에서 뒤로가기를 선택하면 보류 클릭을 닫고 공지 목록을 보여준다', async () => {
  detailApi.mockRejectedValueOnce(new HttpStatusError(503))
  const acknowledge = vi.spyOn(nativePushBridge, 'acknowledgeNativePush')
  mount(noticePushEntry())
  await screen.findByRole('button', { name: '다시 시도하기' })
  fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
  expect(await screen.findByText('서버 공지 1')).toBeVisible()
  expect(acknowledge).toHaveBeenCalledExactlyOnceWith('service-42')
})

it('새 공지로 이동한 뒤 이전 공지의 늦은 성공은 새 클릭이나 화면을 덮지 않는다', async () => {
  const older = createDeferred<NoticeDetail>()
  detailApi.mockImplementation((id) =>
    id === 42 ? older.promise : Promise.resolve(detail(id)),
  )
  const acknowledge = vi.spyOn(nativePushBridge, 'acknowledgeNativePush')
  mount(noticePushEntry())
  await waitFor(() => expect(detailApi).toHaveBeenCalledOnce())
  fireEvent.click(screen.getByRole('button', { name: '다른 공지 푸시' }))
  expect(
    await screen.findByRole('heading', { name: '서버 공지 43' }),
  ).toBeVisible()
  await waitFor(() =>
    expect(acknowledge).toHaveBeenCalledExactlyOnceWith('service-43'),
  )
  older.resolve(detail(42))
  await act(async () => {
    await older.promise
  })
  expect(screen.getByRole('heading', { name: '서버 공지 43' })).toBeVisible()
  expect(acknowledge).toHaveBeenCalledOnce()
})

it('StrictMode와 같은 공지의 새 delivery에서도 최신 상세 확인 전에는 ACK하지 않는다', async () => {
  const acknowledge = vi.spyOn(nativePushBridge, 'acknowledgeNativePush')
  const initial = createDeferred<NoticeDetail>()
  detailApi.mockReturnValue(initial.promise)
  mount(noticePushEntry(), undefined, true)
  await waitFor(() => expect(detailApi).toHaveBeenCalled())
  initial.resolve(detail(42))
  await waitFor(() =>
    expect(acknowledge).toHaveBeenCalledExactlyOnceWith('service-42'),
  )
  const initialRequests = detailApi.mock.calls.length
  const next = createDeferred<NoticeDetail>()
  detailApi.mockReturnValueOnce(next.promise)
  fireEvent.click(screen.getByRole('button', { name: '같은 공지 새 푸시' }))
  await waitFor(() =>
    expect(detailApi).toHaveBeenCalledTimes(initialRequests + 1),
  )
  expect(acknowledge).toHaveBeenCalledOnce()
  next.resolve(detail(42))
  await waitFor(() =>
    expect(acknowledge).toHaveBeenLastCalledWith('service-42-new'),
  )
  expect(acknowledge).toHaveBeenCalledTimes(2)
})

describe('service notice API integration', () => {
  it('uses real list types and does not fetch details while rendering the list', async () => {
    listApi.mockResolvedValue({
      notices: [summary(1), summary(2, 'EVENT'), summary(3, 'UPDATE')],
      nextCursor: null,
      hasNext: false,
    })
    mount()
    expect(await screen.findByText('서버 공지 1')).toBeVisible()
    expect(rows()).toHaveLength(3)
    expect(within(rows()[0]).getByText('공지')).toBeVisible()
    expect(within(rows()[1]).getByText('이벤트')).toBeVisible()
    expect(within(rows()[2]).getByText('업데이트')).toBeVisible()
    expect(detailApi).not.toHaveBeenCalled()
  })

  it('records member reads only after detail succeeds and returns to the same list', async () => {
    startAuthenticatedSession('member', 1)
    let finish!: (value: NoticeDetail) => void
    detailApi.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    mount()
    await screen.findByText('서버 공지 1')
    expect(row()).toHaveAttribute('data-read', 'false')
    fireEvent.click(row())
    await waitFor(() => expect(detailApi).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('실제 API 본문')).not.toBeInTheDocument()
    await act(async () => {
      readIds.add(1)
      finish(detail(1))
    })
    expect(await screen.findByText('실제 API 본문')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    await waitFor(() => expect(row()).toHaveAttribute('data-read', 'true'))
  })

  it('keeps guest notices unread after a successful detail view', async () => {
    mount()
    await screen.findByText('서버 공지 1')
    fireEvent.click(row())
    expect(await screen.findByText('실제 API 본문')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    await waitFor(() => expect(row()).toHaveAttribute('data-read', 'false'))
    expect(readIds.size).toBe(0)
  })

  it('refetches detail on each selection even while the detail is cached', async () => {
    startAuthenticatedSession('member', 1)
    mount()
    await screen.findByText('서버 공지 1')
    fireEvent.click(row())
    await screen.findByText('실제 API 본문')
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    await screen.findByText('서버 공지 1')
    fireEvent.click(row())
    await waitFor(() => expect(detailApi).toHaveBeenCalledTimes(2))
  })

  it('retries a failed detail without advertising a successful read', async () => {
    startAuthenticatedSession('member', 1)
    detailApi.mockRejectedValueOnce(new HttpStatusError(503))
    mount()
    await screen.findByText('서버 공지 1')
    fireEvent.click(row())
    fireEvent.click(
      await screen.findByRole('button', { name: '다시 시도하기' }),
    )
    expect(await screen.findByText('실제 API 본문')).toBeVisible()
    expect(detailApi).toHaveBeenCalledTimes(2)
  })

  it('removes a deleted notice, shows a toast and returns to the service tab', async () => {
    detailApi.mockRejectedValue(new HttpStatusError(404))
    mount()
    await screen.findByText('서버 공지 1')
    listApi.mockResolvedValue({ notices: [], nextCursor: null, hasNext: false })
    fireEvent.click(row())
    expect(await screen.findByText('확인할 수 없는 공지예요')).toBeVisible()
    expect(
      await screen.findByRole('tab', { name: '서비스 공지' }),
    ).toHaveAttribute('aria-selected', 'true')
    await waitFor(() =>
      expect(screen.queryByText('서버 공지 1')).not.toBeInTheDocument(),
    )
  })

  it('keeps loaded rows after a next-page failure and retries the opaque cursor once', async () => {
    const observer = mockIntersectionObserver()
    listApi
      .mockResolvedValueOnce({
        notices: [summary(1)],
        hasNext: true,
        nextCursor: 'opaque-cursor',
      })
      .mockRejectedValueOnce(new HttpStatusError(503))
      .mockResolvedValue({
        notices: [summary(2)],
        hasNext: false,
        nextCursor: null,
      })
    mount()
    await screen.findByText('서버 공지 1')
    observer.triggerAllIntersects()
    observer.triggerAllIntersects()
    fireEvent.click(
      await screen.findByRole('button', { name: '다시 시도하기' }),
    )
    expect(await screen.findByText('서버 공지 2')).toBeVisible()
    expect(rows()).toHaveLength(2)
    expect(listApi).toHaveBeenCalledTimes(3)
    expect(listApi.mock.calls[1][0].cursor).toBe('opaque-cursor')
    expect(listApi.mock.calls[2][0].cursor).toBe('opaque-cursor')
  })

  it('isolates guest and member list caches on login and logout', async () => {
    readIds.add(1)
    mount()
    await screen.findByText('서버 공지 1')
    expect(row()).toHaveAttribute('data-read', 'false')
    act(() => startAuthenticatedSession('member', 1))
    await waitFor(() => expect(row()).toHaveAttribute('data-read', 'true'))
    act(() => clearAuthSession())
    await waitFor(() => expect(row()).toHaveAttribute('data-read', 'false'))
    expect(listApi).toHaveBeenCalledTimes(3)
  })

  it('continues pagination when the sentinel becomes visible during a list refresh', async () => {
    let isIntersecting = false
    const observer = mockIntersectionObserver({
      isIntersecting: () => isIntersecting,
      triggerOnObserve: true,
    })
    const firstPage = {
      notices: Array.from({ length: 10 }, (_, i) => summary(i + 1)),
      nextCursor: 'page-two',
      hasNext: true,
    }
    let finishRefresh!: (value: typeof firstPage) => void
    listApi
      .mockResolvedValueOnce(firstPage)
      .mockImplementationOnce(
        () => new Promise((resolve) => (finishRefresh = resolve)),
      )
      .mockResolvedValue({
        notices: Array.from({ length: 10 }, (_, i) => summary(i + 11)),
        nextCursor: null,
        hasNext: false,
      })
    const { client } = mount()
    await waitFor(() => expect(rows()).toHaveLength(10))
    void client.refetchQueries({
      queryKey: noticeQueryKeys.infiniteList(getAuthSessionVersion()),
      exact: true,
    })
    await waitFor(() => expect(listApi).toHaveBeenCalledTimes(2))
    isIntersecting = true
    observer.triggerAllIntersects()
    await act(async () => finishRefresh(firstPage))
    await waitFor(() => expect(rows()).toHaveLength(20))
    expect(listApi.mock.calls.map(([params]) => params.cursor)).toEqual([
      null,
      null,
      'page-two',
    ])
  })

  it('does not request the notice list while on the news tab or a direct detail entry', async () => {
    const view = mount('/notifications')
    expect(listApi).not.toHaveBeenCalled()
    view.unmount()
    mount('/notifications?tab=notice&notice=1')
    await screen.findByText('실제 API 본문')
    expect(listApi).not.toHaveBeenCalled()
  })
  it('retries a real initial list error and renders an honest empty response', async () => {
    listApi
      .mockRejectedValueOnce(new HttpStatusError(400))
      .mockResolvedValue({ notices: [], nextCursor: null, hasNext: false })
    mount()
    fireEvent.click(
      await screen.findByRole('button', { name: '다시 시도하기' }),
    )
    expect(await screen.findByText('등록된 공지사항이 없어요.')).toBeVisible()
    expect(detailApi).not.toHaveBeenCalled()
  })

  it('offers retry when an empty cached list fails to refresh', async () => {
    listApi
      .mockResolvedValueOnce({
        notices: [],
        nextCursor: null,
        hasNext: false,
      })
      .mockRejectedValueOnce(new HttpStatusError(503))
      .mockResolvedValue({
        notices: [summary(1)],
        nextCursor: null,
        hasNext: false,
      })
    const { client } = mount()
    expect(await screen.findByText('등록된 공지사항이 없어요.')).toBeVisible()
    void client.refetchQueries({
      queryKey: noticeQueryKeys.infiniteList(getAuthSessionVersion()),
      exact: true,
    })
    fireEvent.click(
      await screen.findByRole('button', { name: '다시 시도하기' }),
    )
    expect(await screen.findByText('서버 공지 1')).toBeVisible()
    expect(
      screen.queryByText('등록된 공지사항이 없어요.'),
    ).not.toBeInTheDocument()
  })

  it('uses the same date and renders API attachments through the existing image viewer', async () => {
    detailApi.mockResolvedValue({
      ...detail(1),
      images: [
        {
          assetId: 'a',
          image: {
            assetId: 'a',
            role: 'NOTICE_DETAIL',
            status: 'READY',
            defaultSource: {
              url: 'https://example.com/notice.png',
              width: 300,
              height: 600,
              mimeType: 'image/png',
            },
            sourceSets: [],
          },
        },
      ],
    })
    mount()
    await screen.findByText('서버 공지 1')
    expect(within(row()).getByText('2026.12.13')).toBeVisible()
    fireEvent.click(row())
    const button = await screen.findByRole('button', {
      name: '첨부 이미지 1 크게 보기',
    })
    expect(screen.getByText('2026.12.13')).toBeVisible()
    const user = userEvent.setup()
    await user.click(button)
    expect(
      await screen.findByRole('dialog', { name: '공지 이미지 크게 보기' }),
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', { name: '공지 이미지 크게 보기 닫기' }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(button).toHaveFocus())
  })

  it('keeps loaded pages across details and tabs, then restores them after cache eviction', async () => {
    const observer = mockIntersectionObserver()
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    listApi.mockImplementation(async ({ cursor }) => ({
      notices: Array.from({ length: 10 }, (_, i) =>
        summary((cursor ? 10 : 0) + i + 1),
      ),
      nextCursor: cursor ? null : 'page-two',
      hasNext: !cursor,
    }))
    const { client } = mount()
    await screen.findByText('서버 공지 1')
    observer.triggerAllIntersects()
    await waitFor(() => expect(rows()).toHaveLength(20))
    fireEvent.click(row())
    await screen.findByText('실제 API 본문')
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    await waitFor(() => expect(rows()).toHaveLength(20))
    fireEvent.click(screen.getByRole('tab', { name: '소식 알림' }))
    fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
    expect(rows()).toHaveLength(20)
    vi.stubGlobal('scrollY', 800)
    fireEvent.scroll(window)
    fireEvent.click(screen.getByRole('button', { name: '다른 화면' }))
    expect(
      screen.getByRole('heading', { name: '다른 화면 도착' }),
    ).toBeVisible()
    client.removeQueries({ queryKey: noticeQueryKeys.all })
    listApi.mockClear()
    scrollTo.mockClear()
    fireEvent.click(screen.getByRole('button', { name: '브라우저 뒤로' }))
    await waitFor(() => expect(rows()).toHaveLength(20))
    await waitFor(() =>
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 800, behavior: 'auto' }),
    )
    expect(listApi.mock.calls.map(([params]) => params.cursor)).toEqual([
      null,
      'page-two',
    ])
  })

  it('does not reuse a fresh guest detail to skip the authenticated read on login', async () => {
    mount('/notifications?tab=notice&notice=1')
    await screen.findByText('실제 API 본문')
    expect(readIds.size).toBe(0)
    act(() => startAuthenticatedSession('member', 1))
    await waitFor(() => expect(detailApi).toHaveBeenCalledTimes(2))
    expect(readIds.has(1)).toBe(true)
  })

  it('ignores an old member list response that arrives after logout', async () => {
    startAuthenticatedSession('member', 1)
    let finish!: (value: Awaited<ReturnType<typeof getNotices>>) => void
    listApi.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    mount()
    await waitFor(() => expect(listApi).toHaveBeenCalledTimes(1))
    act(() => clearAuthSession())
    await screen.findByText('서버 공지 1')
    await act(async () =>
      finish({
        notices: [{ ...summary(1), title: '이전 회원 응답', read: true }],
        hasNext: false,
        nextCursor: null,
      }),
    )
    expect(row()).toHaveAttribute('data-read', 'false')
    expect(screen.queryByText('이전 회원 응답')).not.toBeInTheDocument()
  })

  it('blocks an invalid detail id without making a detail request', async () => {
    mount('/notifications?tab=notice&notice=-1')
    await screen.findByText('확인할 수 없는 공지예요')
    expect(detailApi).not.toHaveBeenCalled()
    expect(await screen.findByText('서버 공지 1')).toBeVisible()
  })
  it('keeps a successful detail read when an older list refetch completes later', async () => {
    startAuthenticatedSession('member', 1)
    const { client } = mount()
    await screen.findByText('서버 공지 1')
    let finish!: (value: Awaited<ReturnType<typeof getNotices>>) => void
    const stalePage = {
      notices: [{ ...summary(1), read: false }],
      hasNext: false,
      nextCursor: null,
    }
    listApi.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const key = noticeQueryKeys.infiniteList(getAuthSessionVersion())
    void client.refetchQueries({ queryKey: key, exact: true })
    await waitFor(() => expect(listApi).toHaveBeenCalledTimes(2))
    fireEvent.click(row())
    await screen.findByText('실제 API 본문')
    const cachedRead = () =>
      client.getQueryData<{ pages: Array<{ notices: NoticeSummary[] }> }>(key)
        ?.pages[0].notices[0].read
    await waitFor(() => expect(cachedRead()).toBe(true))
    await act(async () => finish(stalePage))
    await waitFor(() => expect(cachedRead()).toBe(true))
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    await waitFor(() => expect(row()).toHaveAttribute('data-read', 'true'))
  })

  it('allows a republished notice after a cached successful detail later returned 404', async () => {
    mount()
    await screen.findByText('서버 공지 1')
    fireEvent.click(row())
    await screen.findByText('실제 API 본문')
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    await screen.findByText('서버 공지 1')
    detailApi.mockRejectedValueOnce(new HttpStatusError(404))
    fireEvent.click(row())
    await screen.findByRole('tab', { name: '서비스 공지' })
    await screen.findByText('서버 공지 1')
    fireEvent.click(row())
    expect(await screen.findByText('실제 API 본문')).toBeVisible()
  })

  it('keeps the restoration page target and scroll pending after a restore request fails', async () => {
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    saveNotificationHistory({
      entryKey: 'restore',
      sessionVersion: getAuthSessionVersion(),
      isMember: false,
      news: { visibleCount: 10 },
      newsScroll: 0,
      noticeScroll: 1800,
      noticeVisibleCount: 30,
    })
    let secondFailed = false
    listApi.mockImplementation(async ({ cursor }) => {
      if (cursor === 'p2' && !secondFailed) {
        secondFailed = true
        throw new HttpStatusError(503)
      }
      const page = cursor ? Number(cursor.slice(1)) : 1
      return {
        notices: Array.from({ length: 10 }, (_, i) =>
          summary((page - 1) * 10 + i + 1),
        ),
        hasNext: page < 4,
        nextCursor: page < 4 ? `p${page + 1}` : null,
      }
    })
    mount({ pathname: '/notifications', search: '?tab=notice', key: 'restore' })
    const retry = await screen.findByRole('button', { name: '다시 시도하기' })
    expect(scrollTo).not.toHaveBeenCalledWith({ top: 1800, behavior: 'auto' })
    fireEvent.click(retry)
    await waitFor(() => expect(rows()).toHaveLength(30))
    await waitFor(() =>
      expect(scrollTo).toHaveBeenLastCalledWith({
        top: 1800,
        behavior: 'auto',
      }),
    )
    expect(listApi.mock.calls.map(([params]) => params.cursor)).toEqual([
      null,
      'p2',
      'p2',
      'p3',
    ])
  })

  it('handles an invalid direct detail entry in the app StrictMode without a stuck loader', async () => {
    render(
      <StrictMode>
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <MemoryRouter
            initialEntries={['/notifications?tab=notice&notice=-1']}
          >
            <NotificationsPage />
            <ToastRegion />
          </MemoryRouter>
        </QueryClientProvider>
      </StrictMode>,
    )
    expect(await screen.findByText('서버 공지 1')).toBeVisible()
    expect(screen.getAllByText('확인할 수 없는 공지예요')).toHaveLength(1)
    expect(detailApi).not.toHaveBeenCalled()
  })
})
