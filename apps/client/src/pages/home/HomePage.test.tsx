import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { getMagazineDetailPath } from '@/app/router/routePaths'
import { HomePage } from '@/pages/home/HomePage'

const { mockGetHotSnsRestaurants } = vi.hoisted(() => ({
  mockGetHotSnsRestaurants: vi.fn(),
}))
const { mockStartKakaoOAuth } = vi.hoisted(() => ({
  mockStartKakaoOAuth: vi.fn(),
}))

vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({
    startKakaoOAuth: mockStartKakaoOAuth,
  }),
}))

vi.mock('@/shared/hooks', () => ({
  useAuthStatus: () => ({
    isAuthenticated: false,
    status: 'unauthenticated',
  }),
}))

const { mockGetMagazineBanners } = vi.hoisted(() => ({
  mockGetMagazineBanners: vi.fn(),
}))

vi.mock('@/features/magazine/api/getMagazineBanners', () => ({
  getMagazineBanners: mockGetMagazineBanners,
}))

vi.mock('@/pages/home/api/getHotSnsRestaurants', () => ({
  getHotSnsRestaurants: mockGetHotSnsRestaurants,
}))

const LocationProbe = () => {
  const location = useLocation()

  return <div data-testid="location-pathname">{location.pathname}</div>
}

const renderHomePage = () => {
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
      <MemoryRouter initialEntries={[ROUTES.home]}>
        <HomePage />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('HomePage', () => {
  beforeEach(() => {
    mockGetMagazineBanners.mockResolvedValue({
      banners: [
        {
          magazineId: 1,
          title: '도쿄 미식 큐레이션 배너',
          bannerImageUrl: 'https://example.com/home-banner.jpg',
          instagramRedirectUrl:
            'https://www.instagram.com/hashi_tokyo_curation/',
        },
      ],
    })
    mockGetHotSnsRestaurants.mockResolvedValue([
      {
        imageAlt: '돈카츠 후쿠마루 도쿄역 야에스점 대표 이미지',
        imageUrl: 'https://example.com/tonkatsu.jpg',
        name: '돈카츠 후쿠마루 도쿄역 야에스점',
        restaurantId: 'tokyo/sushi',
        summary: 'SNS에서 핫한 돈카츠',
      },
      {
        imageAlt: '숯불 규카츠 미야비 긴자 본점 대표 이미지',
        imageUrl: 'https://example.com/gyukatsu.jpg',
        name: '숯불 규카츠 미야비 긴자 본점',
        restaurantId: '102',
        summary: 'SNS에서 핫한 규카츠',
      },
    ])
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
    window.sessionStorage.clear()
    document.body.style.overflow = ''
  })

  it('restores the app home scroller after coming back from restaurant detail', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'HASHINavigation/1',
    )
    vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
    window.sessionStorage.setItem('hashi:home-auth-gate-shown', 'true')
    const Detail = () => {
      const navigate = useNavigate()
      return <button onClick={() => navigate(-1)}>Return from detail</button>
    }
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter
          initialEntries={[{ pathname: '/', key: 'app-home-return' }]}
        >
          <main data-page-scroll="">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/restaurants/:id" element={<Detail />} />
            </Routes>
          </main>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    const scroller = screen.getByRole('main')
    scroller.scrollTo = vi.fn((options: ScrollToOptions) => {
      scroller.scrollTop = options.top ?? 0
    }) as typeof scroller.scrollTo
    const link = await screen.findByRole('link', {
      name: /숯불 규카츠 미야비 긴자 본점/,
    })
    await waitFor(() => expect(scroller.scrollTo).toHaveBeenCalled())
    scroller.scrollTop = 300
    fireEvent.scroll(scroller)
    fireEvent.click(link)
    scroller.scrollTop = 0
    fireEvent.click(screen.getByRole('button', { name: 'Return from detail' }))

    expect(
      await screen.findByRole('link', { name: /숯불 규카츠 미야비 긴자 본점/ }),
    ).toBeVisible()
    await waitFor(() => expect(scroller.scrollTop).toBe(300))
  })

  it('links the home banner and primary entries to their routes', async () => {
    renderHomePage()

    expect(
      screen.getByRole('link', { name: '식당 또는 메뉴 검색하기' }),
    ).toHaveAttribute('href', ROUTES.search)
    expect(
      await screen.findByRole('link', { name: '도쿄 미식 큐레이션 배너' }),
    ).toHaveAttribute('href', getMagazineDetailPath('1'))
    expect(screen.getByRole('link', { name: '하시 PICK' })).toHaveAttribute(
      'href',
      ROUTES.hashiPickRestaurants,
    )
    expect(screen.getByRole('link', { name: '인기 맛집' })).toHaveAttribute(
      'href',
      ROUTES.popularRestaurants,
    )
    expect(screen.getByRole('link', { name: '매거진' })).toHaveAttribute(
      'href',
      ROUTES.magazines,
    )
    expect(screen.getByRole('link', { name: '오늘의 식당' })).toHaveAttribute(
      'href',
      ROUTES.todayRestaurant,
    )
  })

  it('opens the magazine detail even without an Instagram URL or title', async () => {
    mockGetMagazineBanners.mockResolvedValue({
      banners: [
        {
          magazineId: 42,
          bannerImageUrl: 'https://example.com/home-banner-without-link.jpg',
        },
      ],
    })

    renderHomePage()

    expect(
      await screen.findByRole('region', { name: '맛집 큐레이션 배너' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: '맛집 큐레이션 배너' }),
    ).toHaveAttribute('src', 'https://example.com/home-banner-without-link.jpg')
    fireEvent.click(screen.getByRole('link', { name: '맛집 큐레이션 배너' }))
    expect(screen.getByTestId('location-pathname')).toHaveTextContent(
      getMagazineDetailPath('42'),
    )
  })

  it('shows loading states while home banners and SNS restaurants are pending', () => {
    mockGetMagazineBanners.mockImplementation(
      () =>
        new Promise(() => {
          // Keep the banner query pending so the curation skeleton remains visible.
        }),
    )
    mockGetHotSnsRestaurants.mockImplementation(
      () =>
        new Promise(() => {
          // Keep the SNS query pending so the list skeleton remains visible.
        }),
    )

    renderHomePage()

    expect(screen.getByLabelText('맛집 큐레이션 배너 로딩 중')).toBeVisible()

    const snsSection = screen.getByRole('region', {
      name: 'SNS에서 핫한 일본 식당',
    })
    expect(
      within(snsSection).getAllByTestId('home-sns-skeleton-item')[0],
    ).toBeVisible()
  })

  it('moves to anywhere reservation only when the CTA button is clicked', () => {
    renderHomePage()

    fireEvent.click(screen.getByRole('button', { name: '예약하기' }))

    expect(screen.getByTestId('location-pathname')).toHaveTextContent(
      ROUTES.anywhereReservation,
    )
  })

  it('starts Kakao OAuth from the login bottom sheet with the home path', () => {
    renderHomePage()

    fireEvent.click(screen.getByRole('button', { name: '카카오로 로그인하기' }))

    expect(mockStartKakaoOAuth).toHaveBeenCalledWith(ROUTES.home)
  })

  it('moves to search page when the search entry is clicked', () => {
    renderHomePage()

    const searchEntry = screen.getByRole('link', {
      name: '식당 또는 메뉴 검색하기',
    })

    fireEvent.click(searchEntry)

    expect(screen.getByTestId('location-pathname')).toHaveTextContent(
      ROUTES.search,
    )
  })

  it('links SNS hot restaurants to restaurant detail pages', async () => {
    renderHomePage()

    expect(
      await screen.findByRole('link', {
        name: /돈카츠 후쿠마루 도쿄역 야에스점/,
      }),
    ).toHaveAttribute('href', '/restaurants/tokyo%2Fsushi')
    expect(
      screen.getByRole('link', { name: /숯불 규카츠 미야비 긴자 본점/ }),
    ).toHaveAttribute('href', '/restaurants/102')
  })

  it('shows ImageFallback when an SNS hot restaurant image request fails', async () => {
    renderHomePage()

    const image = await screen.findByRole('img', {
      name: '돈카츠 후쿠마루 도쿄역 야에스점 대표 이미지',
    })

    fireEvent.error(image)

    expect(image).not.toBeInTheDocument()
    expect(
      screen.getByLabelText('돈카츠 후쿠마루 도쿄역 야에스점 대표 이미지'),
    ).toBeVisible()
  })

  it('hides the SNS hot restaurant section when the API returns no restaurants', async () => {
    mockGetHotSnsRestaurants.mockResolvedValue([])

    renderHomePage()

    await screen.findByRole('region', { name: '맛집 큐레이션 배너' })

    expect(
      screen.queryByRole('region', { name: 'SNS에서 핫한 일본 식당' }),
    ).not.toBeInTheDocument()
  })

  it('shows the auth gate only once in the same browser session', () => {
    renderHomePage()

    expect(screen.getByText('간편하게 로그인하고')).toBeInTheDocument()

    cleanup()
    renderHomePage()

    expect(screen.queryByText('간편하게 로그인하고')).not.toBeInTheDocument()
  })
})
