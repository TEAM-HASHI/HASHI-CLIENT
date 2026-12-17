import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { ErrorBoundary } from 'react-error-boundary'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MypagePage } from '@/pages/mypage/MypagePage'
import { clearAuthSession } from '@/shared/auth/authSession'

const { mockRequest, mockNavigate } = vi.hoisted(() => ({
  mockRequest: vi.fn(),
  mockNavigate: vi.fn(),
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock('@/shared/api/request', () => ({
  request: mockRequest,
}))

const renderMypagePage = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        throwOnError: false,
      },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary fallback={<p role="alert">boundary error</p>}>
        <MypagePage />
      </ErrorBoundary>
    </QueryClientProvider>,
  )
}

describe('MypagePage', () => {
  it('이벤트 배너를 누르면 친구 초대 페이지로 이동한다', async () => {
    renderMypagePage()
    const user = (await import('@testing-library/user-event')).default.setup()
    await user.click(await screen.findByRole('button', { name: '친구 초대' }))
    expect(mockNavigate).toHaveBeenCalledWith('/friend-invite', {
      state: { fromMypage: true },
    })
    expect(screen.getAllByRole('button', { name: '친구 초대' })).toHaveLength(1)
    expect(screen.queryByText(/2000 포인트 지급/)).not.toBeInTheDocument()
  })

  it('배너 조회가 실패해도 프로필과 메뉴를 표시한다', async () => {
    const fallback = mockRequest.getMockImplementation()!
    mockRequest.mockImplementation((path: string) =>
      path === '/api/v1/event-banners'
        ? Promise.reject(new Error('failed'))
        : fallback(path),
    )
    renderMypagePage()
    expect(
      await screen.findByRole('button', { name: '최근 본 식당' }),
    ).toBeVisible()
    expect(screen.queryByRole('region', { name: '이벤트 배너' })).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('최근 본 식당 메뉴는 전용 목록 화면으로 이동한다', async () => {
    renderMypagePage()
    const user = (await import('@testing-library/user-event')).default.setup()
    await user.click(
      await screen.findByRole('button', { name: '최근 본 식당' }),
    )
    expect(mockNavigate).toHaveBeenCalledWith('/mypage/recent-restaurants')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      mockRequest.mock.calls.some(
        ([path]) => path === '/api/v1/users/me/saved-restaurants/count',
      ),
    ).toBe(false)
  })
  beforeEach(() => {
    mockRequest.mockImplementation((path: string) => {
      if (path === '/api/v1/event-banners') {
        return Promise.resolve({
          banners: [
            {
              bannerId: 1,
              imageUrl: 'https://example.com/1.jpg',
              linkUrl: 'https://hashi.kr/friend-invite',
            },
          ],
        })
      }
      if (path === '/api/v1/users/me/profile-summary') {
        return Promise.resolve({
          nickname: '테스트유저',
          profileImageUrl: 'https://example.com/profile.png',
        })
      }

      if (path === '/api/v1/points/me') {
        return Promise.resolve({ balance: 7000 })
      }

      return Promise.resolve({ reviewCount: 8 })
    })
  })

  afterEach(() => {
    cleanup()
    clearAuthSession()
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('shows loading screen before required API responses settle', async () => {
    const defaultRequest = mockRequest.getMockImplementation()!
    mockRequest.mockImplementation((path: string, ...args: unknown[]) =>
      path === '/api/v1/users/me/profile-summary'
        ? new Promise(() => {})
        : defaultRequest(path, ...args),
    )

    renderMypagePage()

    expect(await screen.findByRole('status')).toHaveTextContent(
      '맛있는 예약을 준비하고 있어요.',
    )
    expect(
      screen.queryByRole('heading', { name: '테스트유저님' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('0 P')).not.toBeInTheDocument()
  })

  it('lets API request failures propagate to the error boundary', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const defaultRequest = mockRequest.getMockImplementation()!
    mockRequest.mockImplementation((path: string, ...args: unknown[]) =>
      path === '/api/v1/points/me'
        ? Promise.reject(new Error('point request failed'))
        : defaultRequest(path, ...args),
    )

    renderMypagePage()

    expect(await screen.findByRole('alert')).toHaveTextContent('boundary error')
    expect(screen.queryByText('0 P')).not.toBeInTheDocument()
  })

  it.each([null, {}])(
    'does not show a fabricated zero when the review count response is invalid: %j',
    async (response) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const defaultRequest = mockRequest.getMockImplementation()!
      mockRequest.mockImplementation((path: string, ...args: unknown[]) =>
        path === '/api/v1/reviews/me/count'
          ? Promise.resolve(response)
          : defaultRequest(path, ...args),
      )

      renderMypagePage()

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'boundary error',
      )
      expect(
        screen.queryByRole('button', { name: /마이 리뷰/ }),
      ).not.toBeInTheDocument()
    },
  )

  it('웹의 서비스 알림 메뉴는 이동 없이 안내를 열고 확인하면 닫는다', async () => {
    renderMypagePage()
    const user = (await import('@testing-library/user-event')).default.setup()
    const menu = await screen.findByRole('button', { name: '서비스 알림' })
    await user.click(menu)

    const dialog = await screen.findByRole('dialog', { name: '알림 설정' })
    expect(dialog).toHaveTextContent(
      '알림 설정은 Hashi 앱에서 변경할 수 있어요.',
    )
    expect(mockNavigate).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: '확인' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(menu).toHaveFocus())
  })

  it('앱의 서비스 알림 메뉴는 기존 설정 화면으로 이동한다', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('HASHIApp/1')
    renderMypagePage()
    const user = (await import('@testing-library/user-event')).default.setup()
    await user.click(await screen.findByRole('button', { name: '서비스 알림' }))
    expect(mockNavigate).toHaveBeenCalledWith('/notification-settings')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('기존 프로필 수정과 마이 리뷰 이동을 유지한다', async () => {
    renderMypagePage()
    const user = (await import('@testing-library/user-event')).default.setup()
    await user.click(await screen.findByRole('button', { name: '수정' }))
    expect(mockNavigate).toHaveBeenLastCalledWith('/profile/edit')
    await user.click(screen.getByRole('button', { name: '마이 리뷰 8' }))
    expect(mockNavigate).toHaveBeenLastCalledWith('/my-reviews')
  })
})
