import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BottomNavigationLayout } from '@/app/layout/BottomNavigationLayout'
import { NotificationsPage } from '@/pages/notifications/NotificationsPage'
import { clearAuthSession } from '@/shared/auth/authSession'

const startKakaoOAuth = vi.hoisted(() => vi.fn())
vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({ startKakaoOAuth }),
}))
vi.mock('@/features/notice/api/getNotices', () => ({ getNotices: vi.fn() }))
vi.mock('@/features/notice/api/getNoticeDetail', () => ({
  getNoticeDetail: vi.fn(),
}))
vi.mock('@/features/notification/api/getNotifications', () => ({
  getNotifications: vi.fn(),
}))
vi.mock('@/features/notification/api/getNotificationUnread', () => ({
  getNotificationUnread: vi.fn(),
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
const mount = (entry = '/notifications') =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route element={<BottomNavigationLayout />}>
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>
          <Route path="/" element={<h1>홈 도착</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
beforeEach(() => {
  clearAuthSession()
  sessionStorage.clear()
  startKakaoOAuth.mockClear()
})
afterEach(cleanup)
describe('소식 비회원 경로', () => {
  it('로그인 완료 후 소식 화면으로 복귀하도록 요청한다', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: '카카오로 로그인하기' }))
    expect(startKakaoOAuth).toHaveBeenCalledWith('/notifications')
  })
  it('비회원 소식에만 하단 메뉴를 표시한다', () => {
    mount()
    expect(
      screen.getByRole('navigation', { name: '하단 내비게이션' }),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('tab', { name: '서비스 공지' }))
    expect(
      screen.queryByRole('navigation', { name: '하단 내비게이션' }),
    ).not.toBeInTheDocument()
  })
  it('비회원 하단 홈 메뉴로 이동한다', () => {
    mount()
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: '하단 내비게이션' }),
      ).getByRole('button', { name: '홈' }),
    )
    expect(screen.getByRole('heading', { name: '홈 도착' })).toBeVisible()
  })
  it('이전 검수 파라미터로 회원 화면이나 예시 알림을 노출하지 않는다', () => {
    mount('/notifications?previewNews=list&previewUser=member')
    expect(
      screen.getByRole('button', { name: '카카오로 로그인하기' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('list', { name: '소식 알림 목록' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('navigation', { name: '하단 내비게이션' }),
    ).toBeVisible()
  })
})
