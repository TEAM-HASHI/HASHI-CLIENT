import { ToastRegion, toastQueue } from '@hashi/hds-ui'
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

import { BottomNavigationLayout } from '@/app/layout/BottomNavigationLayout'
import { NotificationsPage } from '@/pages/notifications/NotificationsPage'
import { mockIntersectionObserver } from '@/test/mockIntersectionObserver'

const auth = vi.hoisted(() => ({ isAuthenticated: false }))
const startKakaoOAuth = vi.hoisted(() => vi.fn())
vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({ startKakaoOAuth }),
}))
vi.mock('@/shared/hooks/useAuthStatus', () => ({ useAuthStatus: () => auth }))

const renderPage = (entry = '/notifications?tab=notice') =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route element={<BottomNavigationLayout />}>
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>
        <Route path="*" element={<Destination />} />
      </Routes>
      <ToastRegion />
    </MemoryRouter>,
  )
const Destination = () => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <h1>{pathname}</h1>
      <button onClick={() => navigate(-1)}>알림으로 돌아가기</button>
    </>
  )
}
const HistoryControls = () => {
  const navigate = useNavigate()
  return (
    <>
      <button onClick={() => navigate(-1)}>브라우저 뒤로</button>
      <button onClick={() => navigate(1)}>브라우저 앞으로</button>
    </>
  )
}
const firstNotice = () =>
  screen.getByRole('button', { name: /하시의 공지사항 안내합니다/ })

beforeEach(() => {
  sessionStorage.clear()
  startKakaoOAuth.mockClear()
  auth.isAuthenticated = false
})
afterEach(() => {
  cleanup()
  toastQueue.clear()
  vi.unstubAllGlobals()
})

describe('NotificationsPage publishing', () => {
  it('defaults to news and allows guests to switch to service notices', () => {
    renderPage('/notifications')
    expect(screen.getByRole('tab', { name: '소식 알림' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
    expect(firstNotice()).toBeVisible()
    expect(screen.getByRole('tab', { name: '서비스 공지' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('shows ten notices with all three types and loads ten more on intersection', async () => {
    const observer = mockIntersectionObserver()
    renderPage()
    expect(
      within(
        screen.getByRole('list', { name: '서비스 공지 목록' }),
      ).getAllByRole('listitem'),
    ).toHaveLength(10)
    expect(screen.getAllByText('공지').length).toBeGreaterThan(0)
    expect(screen.getAllByText('이벤트').length).toBeGreaterThan(0)
    expect(screen.getAllByText('업데이트').length).toBeGreaterThan(0)
    observer.triggerAllIntersects()
    await waitFor(() =>
      expect(
        within(
          screen.getByRole('list', { name: '서비스 공지 목록' }),
        ).getAllByRole('listitem'),
      ).toHaveLength(20),
    )
  })

  it('keeps the loaded guest notice list when the bottom menu appears and disappears', async () => {
    const observer = mockIntersectionObserver()
    renderPage('/notifications?tab=notice')
    observer.triggerAllIntersects()
    const countNotices = () =>
      within(
        screen.getByRole('list', { name: '서비스 공지 목록' }),
      ).getAllByRole('listitem')
    await waitFor(() => expect(countNotices()).toHaveLength(20))
    fireEvent.click(screen.getByRole('tab', { name: '소식 알림' }))
    expect(
      screen.getByRole('navigation', { name: '하단 내비게이션' }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
    expect(countNotices()).toHaveLength(20)
    expect(
      screen.queryByRole('navigation', { name: '하단 내비게이션' }),
    ).not.toBeInTheDocument()
  })

  it('keeps a guest notice unread after opening detail and returning', () => {
    renderPage()
    fireEvent.click(firstNotice())
    expect(
      screen.getByRole('heading', {
        name: '[ 첫 출시 EVENT ] 하시의 공지사항 안내합니다.',
      }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(firstNotice()).toHaveAttribute('data-read', 'false')
  })

  it('marks a member notice read only after opening it and keeps it clickable', () => {
    auth.isAuthenticated = true
    renderPage()
    expect(firstNotice()).toHaveAttribute('data-read', 'false')
    fireEvent.click(firstNotice())
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(firstNotice()).toHaveAttribute('data-read', 'true')
    fireEvent.click(firstNotice())
    expect(
      screen.getByRole('heading', {
        name: '[ 첫 출시 EVENT ] 하시의 공지사항 안내합니다.',
      }),
    ).toBeVisible()
  })

  it('keeps loaded pages on detail return', async () => {
    const observer = mockIntersectionObserver()
    renderPage()
    observer.triggerAllIntersects()
    await waitFor(() =>
      expect(
        within(
          screen.getByRole('list', { name: '서비스 공지 목록' }),
        ).getAllByRole('listitem'),
      ).toHaveLength(20),
    )
    fireEvent.click(firstNotice())
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(
      within(
        screen.getByRole('list', { name: '서비스 공지 목록' }),
      ).getAllByRole('listitem'),
    ).toHaveLength(20)
  })

  it('shows initial error and restores the list when retried', () => {
    renderPage('/notifications?tab=notice&preview=error')
    expect(
      screen.getByText('정보를 불러오는 중 문제가 발생했어요.'),
    ).toBeVisible()
    expect(
      screen.queryByRole('list', { name: '서비스 공지 목록' }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도하기' }))
    expect(firstNotice()).toBeVisible()
  })

  it('keeps existing notices on a next-page error and retries without duplicates', () => {
    renderPage('/notifications?tab=notice&preview=more-error')
    expect(firstNotice()).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도하기' }))
    expect(
      within(
        screen.getByRole('list', { name: '서비스 공지 목록' }),
      ).getAllByRole('listitem'),
    ).toHaveLength(20)
    expect(
      screen.queryByText('정보를 불러오는 중 문제가 발생했어요.'),
    ).not.toBeInTheDocument()
  })

  it('retries detail error into the same notice', () => {
    renderPage('/notifications?tab=notice&notice=1&preview=detail-error')
    fireEvent.click(screen.getByRole('button', { name: '다시 시도하기' }))
    expect(
      screen.getByRole('heading', {
        name: '[ 첫 출시 EVENT ] 하시의 공지사항 안내합니다.',
      }),
    ).toBeVisible()
  })

  it('removes an unavailable notice with a toast and keeps the service tab', () => {
    renderPage('/notifications?tab=notice&preview=unavailable')
    fireEvent.click(firstNotice())
    expect(screen.getByText('확인할 수 없는 공지예요')).toBeVisible()
    expect(
      screen.queryByRole('heading', {
        name: '[ 첫 출시 EVENT ] 하시의 공지사항 안내합니다.',
      }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /하시의 공지사항 안내합니다/ }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '서비스 공지' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('opens the reused image viewer from a detail attachment', () => {
    renderPage('/notifications?tab=notice&notice=1')
    fireEvent.click(
      screen.getByRole('button', { name: '첨부 이미지 1 크게 보기' }),
    )
    expect(
      screen.getByRole('dialog', { name: '공지 이미지 크게 보기' }),
    ).toBeVisible()
    fireEvent.click(
      screen.getByRole('button', { name: '공지 이미지 크게 보기 닫기' }),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the same title and date in the list and detail', () => {
    renderPage()
    const button = firstNotice()
    const title = '[ 첫 출시 EVENT ] 하시의 공지사항 안내합니다.'
    expect(within(button).getByText('2026.06.29')).toBeVisible()
    fireEvent.click(button)
    expect(screen.getByRole('heading', { name: title })).toBeVisible()
    expect(screen.getByText('2026.06.29')).toBeVisible()
  })

  it('returns an unknown notice ID to the list with an unavailable toast', async () => {
    renderPage('/notifications?tab=notice&notice=999')
    await waitFor(() =>
      expect(screen.getByText('확인할 수 없는 공지예요')).toBeVisible(),
    )
    expect(firstNotice()).toBeVisible()
  })

  it('marks a directly opened member notice read after viewing it', () => {
    auth.isAuthenticated = true
    renderPage('/notifications?tab=notice&notice=1')
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(firstNotice()).toHaveAttribute('data-read', 'true')
  })

  it('does not mark a failed detail as read', () => {
    auth.isAuthenticated = true
    renderPage('/notifications?tab=notice&notice=1&preview=detail-error')
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(firstNotice()).toHaveAttribute('data-read', 'false')
  })
})

describe('통합 소식 알림', () => {
  it('일반 목록 이탈 후 앞으로가기로 돌아와도 공지 개수와 읽음·스크롤을 복원한다', async () => {
    const observer = mockIntersectionObserver()
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    render(
      <MemoryRouter
        initialEntries={['/', '/notifications?tab=notice&previewUser=member']}
        initialIndex={1}
      >
        <Routes>
          <Route element={<BottomNavigationLayout />}>
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>
          <Route path="*" element={<Destination />} />
        </Routes>
        <HistoryControls />
      </MemoryRouter>,
    )
    observer.triggerAllIntersects()
    const noticeList = () =>
      screen.getByRole('list', { name: '서비스 공지 목록' })
    await waitFor(() =>
      expect(within(noticeList()).getAllByRole('listitem')).toHaveLength(20),
    )
    fireEvent.click(firstNotice())
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    vi.stubGlobal('scrollY', 400)
    fireEvent.scroll(window)
    fireEvent.click(screen.getByRole('button', { name: '브라우저 뒤로' }))
    expect(screen.getByRole('heading', { name: '/' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '브라우저 앞으로' }))
    expect(within(noticeList()).getAllByRole('listitem')).toHaveLength(20)
    expect(firstNotice()).toHaveAttribute('data-read', 'true')
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 400, behavior: 'auto' })
  })
  it('일반 비회원 진입에서 로그인 유도를 보여주고 소식 탭 복귀 경로를 전달한다', () => {
    renderPage('/notifications')
    fireEvent.click(screen.getByRole('button', { name: '카카오로 로그인하기' }))
    expect(startKakaoOAuth).toHaveBeenCalledWith('/notifications')
  })
  it('뉴스 fixture는 명시적 검수에서만 노출한다', () => {
    auth.isAuthenticated = true
    renderPage('/notifications')
    expect(
      screen.queryByRole('list', { name: '소식 알림 목록' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('소식 알림은 준비 중이에요.')).toBeVisible()
  })
  it('탭 전환 후에도 읽음 상태와 추가 조회 개수를 유지한다', async () => {
    const observer = mockIntersectionObserver()
    renderPage('/notifications?previewNews=list&previewUser=member')
    const list = () => screen.getByRole('list', { name: '소식 알림 목록' })
    expect(within(list()).getAllByRole('listitem')).toHaveLength(10)
    fireEvent.click(
      screen.getByRole('button', { name: '안 읽음: 예약 요청이 접수되었어요' }),
    )
    fireEvent.click(screen.getByRole('button', { name: '알림으로 돌아가기' }))
    observer.triggerAllIntersects()
    await waitFor(() =>
      expect(within(list()).getAllByRole('listitem')).toHaveLength(15),
    )
    fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
    expect(firstNotice()).toBeVisible()
    fireEvent.click(screen.getByRole('tab', { name: '소식 알림' }))
    expect(within(list()).getAllByRole('listitem')).toHaveLength(15)
    expect(
      screen.getByRole('button', { name: '읽음: 예약 요청이 접수되었어요' }),
    ).toBeEnabled()
  })
  it('소식 검수의 최초 조회 오류를 재시도한다', () => {
    renderPage('/notifications?previewNews=error&previewUser=member')
    fireEvent.click(screen.getByRole('button', { name: '다시 시도하기' }))
    expect(screen.getByRole('list', { name: '소식 알림 목록' })).toBeVisible()
  })

  it('일반 예약 실패는 추천 유무에 공통인 문구를 표시하고 대안 화면으로 이동한다', () => {
    renderPage('/notifications?previewNews=list&previewUser=member')
    expect(
      screen.getByText(
        '다른 시간으로 다시 요청하거나 추천 식당을 확인해 보세요.',
      ),
    ).toBeVisible()
    fireEvent.click(
      screen.getByRole('button', {
        name: '안 읽음: 요청하신 예약은 진행이 어려워요',
      }),
    )
    expect(
      screen.getByRole('heading', {
        name: '/reservations/preview-8/alternatives',
      }),
    ).toBeVisible()
  })

  it('대안 식당 예약 실패를 추가 조회하고 예약 상세에서 돌아오면 읽음을 유지한다', async () => {
    const observer = mockIntersectionObserver()
    renderPage('/notifications?previewNews=list&previewUser=member')
    observer.triggerAllIntersects()
    const notification = await screen.findByRole('button', {
      name: '안 읽음: 예약에 실패했어요',
    })
    expect(
      within(notification).getByText(
        '[이치키누 하카다 부가다] 요청하신 식당에 예약을 시도했지만, 예약이 어려워요',
      ),
    ).toBeVisible()
    fireEvent.click(notification)
    expect(
      screen.getByRole('heading', { name: '/reservations/preview-15/failure' }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '알림으로 돌아가기' }))
    expect(
      screen.getByRole('button', { name: '읽음: 예약에 실패했어요' }),
    ).toBeEnabled()
  })

  it('환불 완료 알림은 예약 상세로 이동하고 복귀하면 읽음 상태를 유지한다', () => {
    renderPage('/notifications?previewNews=list&previewUser=member')
    fireEvent.click(
      screen.getByRole('button', {
        name: '안 읽음: 예약 수수료 4,000원이 환불됐어요',
      }),
    )
    expect(
      screen.getByRole('heading', { name: '/reservations/preview-6' }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '알림으로 돌아가기' }))
    expect(
      screen.getByRole('button', {
        name: '읽음: 예약 수수료 4,000원이 환불됐어요',
      }),
    ).toBeEnabled()
  })

  it('추가 조회 후 목적지에서 돌아오면 목록 개수와 스크롤을 복원한다', async () => {
    const observer = mockIntersectionObserver()
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    vi.stubGlobal('scrollY', 610)
    renderPage('/notifications?previewNews=list&previewUser=member')
    observer.triggerAllIntersects()
    await waitFor(() =>
      expect(
        within(
          screen.getByRole('list', { name: '소식 알림 목록' }),
        ).getAllByRole('listitem'),
      ).toHaveLength(15),
    )
    fireEvent.click(
      screen.getByRole('button', {
        name: '안 읽음: 예약 수수료 4,000원이 환불됐어요',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: '알림으로 돌아가기' }))
    expect(
      within(screen.getByRole('list', { name: '소식 알림 목록' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(15)
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 610, behavior: 'auto' })
  })

  it.each([
    ['예약이 가능해요. 수수료를 입금해 주세요', 'preview-4'],
    ['입금 기한이 3시간 남았어요', 'preview-5'],
  ])('입금 알림에서 안내 주소로 이동한다: %s', (title, id) => {
    renderPage('/notifications?previewNews=list&previewUser=member')
    fireEvent.click(screen.getByRole('button', { name: `안 읽음: ${title}` }))
    expect(
      screen.getByRole('heading', { name: `/reservations/${id}/payment` }),
    ).toBeVisible()
  })

  it('비회원 소식 화면에만 하단 내비게이션이 있고 공지 탭에서는 숨긴다', () => {
    renderPage('/notifications')
    expect(
      screen.getByRole('navigation', { name: '하단 내비게이션' }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
    expect(
      screen.queryByRole('navigation', { name: '하단 내비게이션' }),
    ).not.toBeInTheDocument()
  })

  it('비회원 화면의 활성 홈 탭을 눌러 홈으로 이동한다', () => {
    renderPage('/notifications')
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: '하단 내비게이션' }),
      ).getByRole('button', { name: '홈' }),
    )
    expect(screen.getByRole('heading', { name: '/' })).toBeVisible()
  })

  it('소식 추가 조회 오류 재시도는 기존 항목을 보존하고 중복 없이 추가한다', () => {
    renderPage('/notifications?previewNews=more-error&previewUser=member')
    expect(
      within(screen.getByRole('list', { name: '소식 알림 목록' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(6)
    fireEvent.click(screen.getByRole('button', { name: '다시 시도하기' }))
    expect(
      within(screen.getByRole('list', { name: '소식 알림 목록' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(15)
    expect(
      screen.getByRole('button', { name: '읽음: 예약 요청이 접수되었어요' }),
    ).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
