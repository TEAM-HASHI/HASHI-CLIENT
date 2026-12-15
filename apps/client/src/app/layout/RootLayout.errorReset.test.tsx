import '@testing-library/jest-dom/vitest'
import type { ReactNode } from 'react'

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import {
  createMemoryRouter,
  RouterProvider,
  useLocation,
} from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { connectNativePush } from '@/shared/notifications/nativePush'
import {
  startAuthenticatedSession,
  clearAuthSession,
} from '@/shared/auth/authSession'
import { RootLayout } from '@/app/layout/RootLayout'
import { ROUTES } from '@/app/router/path'
import { NATIVE_NAVIGATION_CHANNEL } from '@/shared/navigation/nativeNavigation'

vi.mock('@/shared/notifications/nativePush', () => ({
  connectNativePush: vi.fn(() => vi.fn()),
}))

vi.mock('@/app/providers/AuthSessionRestoreGate', () => ({
  AuthSessionRestoreGate: ({ children }: { children: ReactNode }) => children,
}))

const { mockCaptureError, mockTrackPageView, mockScrollTo } = vi.hoisted(
  () => ({
    mockCaptureError: vi.fn(),
    mockTrackPageView: vi.fn(),
    mockScrollTo: vi.fn(),
  }),
)

vi.mock('@/shared/lib/analytics', () => ({
  trackPageView: mockTrackPageView,
}))

vi.mock('@/shared/lib/sentry', () => ({
  captureError: mockCaptureError,
}))

const SearchRouteContent = () => {
  const { search } = useLocation()

  if (search === '?keyword=failed') {
    throw new Error('search route failed')
  }

  return <p>search route recovered</p>
}

describe('RootLayout error reset policy', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', mockScrollTo)
  })

  afterEach(() => {
    cleanup()
    clearAuthSession()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    window.history.replaceState({}, '', '/')
  })

  it('leaves the protected route when its actual error fallback is showing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'HASHIApp/1 HASHINavigation/1',
    )
    vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
    const route = ROUTES.reservationRequest
    window.history.replaceState({ idx: 1 }, '', route)
    const FailingReservation = () => {
      throw new Error('reservation route failed')
    }
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <RootLayout />,
          children: [
            { path: ROUTES.mypage, element: <p>Previous screen</p> },
            { path: route, element: <FailingReservation /> },
          ],
        },
      ],
      { initialEntries: [ROUTES.mypage, route] },
    )
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    expect(await screen.findByRole('alert')).toBeInTheDocument()

    fireEvent(
      window,
      new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
        detail: { type: 'back', id: 1, expiresAt: Date.now() + 1000 },
      }),
    )

    expect(await screen.findByText('Previous screen')).toBeInTheDocument()
  })

  it('recovers from a caught route error when search params change', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <RootLayout />,
          children: [
            {
              path: 'search',
              element: <SearchRouteContent />,
            },
          ],
        },
      ],
      { initialEntries: ['/search?keyword=failed'] },
    )

    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('alert')).toBeInTheDocument()

    await act(async () => {
      await router.navigate('/search?keyword=recovered')
    })

    expect(
      await screen.findByText('search route recovered'),
    ).toBeInTheDocument()
  })

  it('keeps a caught route error when only the hash changes', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let routeRenderCount = 0
    const FailingRouteContent = () => {
      routeRenderCount += 1
      throw new Error('route failed')
    }
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <RootLayout />,
          children: [
            {
              path: 'search',
              element: <FailingRouteContent />,
            },
          ],
        },
      ],
      { initialEntries: ['/search?keyword=failed#before'] },
    )

    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    const renderCountAfterError = routeRenderCount

    await act(async () => {
      await router.navigate('/search?keyword=failed#after')
    })

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(routeRenderCount).toBe(renderCountAfterError)
  })

  it('페이지 오류가 표시돼도 준비된 푸시 클릭으로 다른 화면을 열 수 있다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    startAuthenticatedSession('member')
    let receive: Parameters<typeof connectNativePush>[0] | undefined
    vi.mocked(connectNativePush).mockImplementation((listener) => {
      receive = listener
      return vi.fn()
    })
    const Failure = () => {
      throw new Error('route error')
    }
    const router = createMemoryRouter([
      {
        element: <RootLayout />,
        children: [
          { path: '/', element: <Failure /> },
          { path: '/notifications', element: <p>푸시 알림 진입</p> },
        ],
      },
    ])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    expect(await screen.findByRole('alert')).toBeVisible()
    await act(async () => {
      receive?.({
        channel: 'hashi:push:v1',
        documentId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
        kind: 'opened',
        deliveryId: 'm1',
        target: { notificationId: 1, type: 'POINT_REWARDED', targetId: null },
      })
    })
    expect(await screen.findByText('푸시 알림 진입')).toBeVisible()
  })

  it.each(['POINT_REWARDED', 'SERVICE_NOTICE'] as const)(
    '같은 알림 경로의 오류도 새로운 %s 클릭이면 복구한다',
    async (type) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      startAuthenticatedSession('member')
      let receive: Parameters<typeof connectNativePush>[0] | undefined
      vi.mocked(connectNativePush).mockImplementation((listener) => {
        receive = listener
        return vi.fn()
      })
      let fail = true
      const Content = () => {
        if (fail) throw new Error('transient route error')
        return <p>같은 경로 푸시 복구</p>
      }
      const search = type === 'SERVICE_NOTICE' ? '?tab=notice&notice=42' : ''
      const router = createMemoryRouter(
        [
          {
            element: <RootLayout />,
            children: [{ path: '/notifications', element: <Content /> }],
          },
        ],
        { initialEntries: [`/notifications${search}`] },
      )
      render(
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      )
      expect(await screen.findByRole('alert')).toBeVisible()
      fail = false
      await act(async () => {
        receive?.({
          channel: 'hashi:push:v1',
          documentId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
          kind: 'opened',
          deliveryId: `same-route-${type}`,
          target:
            type === 'SERVICE_NOTICE'
              ? { type, targetId: 42 }
              : { type, notificationId: 1, targetId: null },
        })
      })
      expect(router.state.location.search).toBe(search)
      expect(await screen.findByText('같은 경로 푸시 복구')).toBeVisible()
    },
  )
})
