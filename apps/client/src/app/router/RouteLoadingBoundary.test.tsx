import '@testing-library/jest-dom/vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { appRoutes } from '@/app/router/routes'

let isAuthenticated = false

vi.mock('@/shared/hooks/useAuthStatus', () => ({
  useAuthStatus: () => ({
    isAuthenticated,
    status: isAuthenticated ? 'authenticated' : 'unauthenticated',
  }),
}))

vi.mock('@/app/providers/AuthSessionRestoreGate', () => ({
  AuthSessionRestoreGate: ({ children }: { children: ReactNode }) => children,
}))

vi.mock('@/features/magazine/api/getMagazineBanners', () => ({
  getMagazineBanners: vi.fn(async () => ({ banners: [] })),
}))

vi.mock('@/pages/mypage', () => ({
  default: () => <main>마이페이지 화면</main>,
}))

vi.mock(
  '@/pages/loginRequired',
  () =>
    new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          default: () => <main>로그인 필요 페이지</main>,
        })
      }, 200)
    }),
)

vi.mock(
  '@/pages/hashiPick',
  () =>
    new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          default: () => <main>하시픽 화면</main>,
        })
      }, 200)
    }),
)

vi.mock(
  '@/pages/myReviews',
  () =>
    new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          default: () => <main>마이 리뷰</main>,
        })
      }, 200)
    }),
)

vi.mock(
  '@/pages/reservationDetail',
  () =>
    new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          default: () => (
            <main role="status" aria-label="예약 상세 정보를 불러오는 중" />
          ),
        })
      }, 200)
    }),
)

describe('route loading boundary', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    isAuthenticated = false
  })

  it('delays LoadingScreen and keeps it visible for the minimum duration when a lazy route is pending', async () => {
    vi.useFakeTimers()

    const router = createMemoryRouter(appRoutes, {
      initialEntries: ['/login-required'],
    })

    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(149)
    })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })

    expect(screen.getByRole('status')).toHaveTextContent(
      '맛있는 예약을 준비하고 있어요.',
    )
    expect(screen.queryByText('홈')).not.toBeInTheDocument()
    expect(screen.queryByText('마이')).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(299)
    })

    expect(screen.getByRole('status')).toHaveTextContent(
      '맛있는 예약을 준비하고 있어요.',
    )
    expect(screen.queryByText('로그인 필요 페이지')).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })

    expect(screen.getByText('로그인 필요 페이지')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('does not show LoadingScreen for restaurant list routes that render page skeletons', async () => {
    vi.useFakeTimers()

    const router = createMemoryRouter(appRoutes, {
      initialEntries: ['/restaurants/hashi-pick'],
    })

    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150)
    })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(850)
    })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows the reservation detail skeleton without a preceding LoadingScreen', async () => {
    vi.useFakeTimers()
    isAuthenticated = true

    const router = createMemoryRouter(appRoutes, {
      initialEntries: ['/reservations/12'],
    })

    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150)
    })

    expect(
      screen.queryByText('맛있는 예약을 준비하고 있어요.'),
    ).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })

    expect(
      screen.getByRole('status', { name: '예약 상세 정보를 불러오는 중' }),
    ).toBeInTheDocument()
  })

  it('renders the next page as soon as the chunk resolves when the fallback is not shown during an AuthOnly boundary navigation', async () => {
    vi.useFakeTimers()
    isAuthenticated = true

    const router = createMemoryRouter(appRoutes, {
      initialEntries: ['/mypage'],
    })

    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(screen.getByText('마이페이지 화면')).toBeInTheDocument()
    expect(screen.getByText('마이')).toBeInTheDocument()

    await act(async () => {
      await router.navigate('/my-reviews')
    })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByText('마이페이지 화면')).toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(199)
    })

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText('마이 리뷰')).not.toBeInTheDocument()
    expect(screen.getByText('마이페이지 화면')).toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })

    expect(screen.getByText('마이 리뷰')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText('마이페이지 화면')).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(250)
    })

    expect(screen.getByText('마이 리뷰')).toBeInTheDocument()
  })
})
