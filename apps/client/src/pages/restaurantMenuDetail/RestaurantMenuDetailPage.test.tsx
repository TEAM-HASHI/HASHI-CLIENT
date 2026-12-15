import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { ErrorBoundary } from 'react-error-boundary'
import { HttpStatusError } from '@/shared/api/apiError'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getRestaurantMenu } from '@/features/restaurantDetail/api/getRestaurantMenu'
import { getRestaurantMenus } from '@/features/restaurantDetail/api/getRestaurantMenus'
import { getRestaurantSummary } from '@/features/restaurantDetail/api/getRestaurantSummary'
import { getRestaurantPhotoDataSource } from '@/features/restaurantDetail/api/restaurantPhotoSource'
import { RestaurantMenuDetailPage } from '@/pages/restaurantMenuDetail/RestaurantMenuDetailPage'
import { mockIntersectionObserver } from '@/test/mockIntersectionObserver'

const { mockNavigate } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
}))
const { mockStartKakaoOAuth } = vi.hoisted(() => ({
  mockStartKakaoOAuth: vi.fn(),
}))
const { mockParams } = vi.hoisted(() => ({
  mockParams: {
    menuId: '100',
    restaurantId: '10',
  },
}))
const { mockLocationStore } = vi.hoisted(() => ({
  mockLocationStore: {
    state: undefined as
      | { source?: 'today' | 'detail' | 'map'; reservationPrefill?: unknown }
      | undefined,
  },
}))
const { mockAuthStore } = vi.hoisted(() => ({
  mockAuthStore: {
    isAuthenticated: false,
  },
}))
const { mockScrollTo } = vi.hoisted(() => ({
  mockScrollTo: vi.fn(),
}))
const { mockClipboardWriteText } = vi.hoisted(() => ({
  mockClipboardWriteText: vi.fn(),
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useLocation: () => ({
      hash: '',
      pathname: `/restaurants/${mockParams.restaurantId}/menus/${mockParams.menuId}`,
      search: '',
      state: mockLocationStore.state,
    }),
    useNavigate: () => mockNavigate,
    useParams: () => mockParams,
  }
})

vi.mock('@/shared/hooks', async () => {
  const actual =
    await vi.importActual<typeof import('@/shared/hooks')>('@/shared/hooks')

  return {
    ...actual,
    useAuthStatus: () => ({
      isAuthenticated: mockAuthStore.isAuthenticated,
      status: mockAuthStore.isAuthenticated
        ? 'authenticated'
        : 'unauthenticated',
    }),
  }
})

vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({
    startKakaoOAuth: mockStartKakaoOAuth,
  }),
}))

vi.mock('@/features/restaurantDetail/api/getRestaurantMenu', () => ({
  getRestaurantMenu: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/api/getRestaurantMenus', () => ({
  getRestaurantMenus: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/api/getRestaurantSummary', () => ({
  getRestaurantSummary: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/hooks/useRestaurantSaveSummary', () => ({
  useRestaurantSaveSummary: () => ({ saveCount: 7, saved: false }),
}))
vi.mock('@/features/restaurantDetail/api/restaurantPhotoSource', () => ({
  getRestaurantPhotoDataSource: vi.fn(),
}))

const mockedGetRestaurantMenu = vi.mocked(getRestaurantMenu)
const mockedGetRestaurantMenus = vi.mocked(getRestaurantMenus)
const mockedGetRestaurantSummary = vi.mocked(getRestaurantSummary)

const restaurantSummary = {
  restaurantId: 10,
  name: '하시 스시',
  address: '도쿄도 주오구 긴자 1-1',
  imageUrls: ['https://example.com/restaurant.webp'],
  reservationFee: 4_000,
  reviewCount: 2,
}

const selectedMenu = {
  menuId: 100,
  name: '시오라멘',
  description: '담백한 소금 라멘',
  imageUrl: 'https://example.com/shio.webp',
  currency: 'JPY',
  price: 1_000,
  main: true,
  otherMenuCount: 2,
}

const restaurantMenus = {
  menus: [
    {
      menuId: 101,
      name: '쇼유라멘',
      description: '진한 간장 라멘',
      imageUrl: 'https://example.com/shoyu.webp',
      currency: 'JPY',
      price: 1_100,
      main: true,
    },
    {
      menuId: 102,
      name: '미소라멘',
      description: '구수한 된장 라멘',
      imageUrl: 'https://example.com/miso.webp',
      currency: 'JPY',
      price: 1_200,
      main: false,
    },
  ],
  nextCursor: undefined,
  hasNext: false,
}

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, throwOnError: true },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary fallback={<p>페이지 오류</p>}>
        <RestaurantMenuDetailPage />
      </ErrorBoundary>
    </QueryClientProvider>,
  )
}

const reservationPrefill = {
  restaurantId: '10',
  guests: { adult: 2, teen: 0, child: 0 },
  date: '2030-08-01',
  time: '18:00',
}

describe('RestaurantMenuDetailPage', () => {
  beforeEach(() => {
    vi.mocked(getRestaurantPhotoDataSource).mockReturnValue({
      key: 'test',
      source: {
        getPage: vi
          .fn()
          .mockRejectedValue(new Error('Photo count unavailable')),
      },
    })
    mockParams.menuId = '100'
    mockParams.restaurantId = '10'
    mockedGetRestaurantSummary.mockResolvedValue(restaurantSummary)
    mockedGetRestaurantMenu.mockResolvedValue(selectedMenu)
    mockedGetRestaurantMenus.mockResolvedValue(restaurantMenus)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: mockClipboardWriteText,
      },
    })
    vi.stubGlobal('scrollTo', mockScrollTo)
  })

  afterEach(() => {
    document.head
      .querySelectorAll('[data-hashi-seo]')
      .forEach((node) => node.remove())
    document.title = ''
    cleanup()
    mockNavigate.mockClear()
    mockClipboardWriteText.mockClear()
    mockScrollTo.mockClear()
    mockedGetRestaurantSummary.mockReset()
    mockedGetRestaurantMenu.mockReset()
    mockedGetRestaurantMenus.mockReset()
    mockParams.menuId = '100'
    mockParams.restaurantId = '10'
    mockLocationStore.state = undefined
    mockAuthStore.isAuthenticated = false
    vi.unstubAllGlobals()
  })

  it('preserves static SEO instead of publishing a 404 when the menu request fails', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)
    document.head.innerHTML =
      '<meta name="robots" content="index, follow" data-hashi-seo />'
    mockedGetRestaurantMenu.mockRejectedValue(new Error('HTTP 503'))
    renderPage()
    await screen.findByRole('alert')
    expect(
      screen.queryByRole('heading', { name: '404 페이지' }),
    ).not.toBeInTheDocument()
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow',
    )
    consoleError.mockRestore()
  })

  it('keeps a loaded menu noindex while exposing its canonical and restaurant link', async () => {
    renderPage()
    await screen.findByRole('heading', { name: '시오라멘' })
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow',
    )
    expect(
      document.head.querySelector('link[rel="canonical"]'),
    ).toHaveAttribute('href', 'https://www.hashi.kr/restaurants/10/menus/100')
    const schemas = Array.from(
      document.head.querySelectorAll('script[type="application/ld+json"]'),
    ).map((node) => JSON.parse(node.textContent ?? '{}'))
    expect(
      schemas.find((schema) => schema['@type'] === 'BreadcrumbList')
        .itemListElement,
    ).toContainEqual(
      expect.objectContaining({ item: 'https://www.hashi.kr/restaurants/10' }),
    )
  })

  it('keeps restaurant actions and retries a failed menu detail request in place', async () => {
    mockedGetRestaurantMenu.mockRejectedValueOnce(new Error('offline'))
    renderPage()
    const retry = await screen.findByRole('button', { name: '다시 시도' })
    expect(screen.getByRole('button', { name: '예약하기' })).toBeVisible()
    fireEvent.click(retry)
    expect(
      await screen.findByRole('heading', { name: '시오라멘' }),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: '예약하기' })).toBeVisible()
    expect(screen.queryByText('페이지 오류')).not.toBeInTheDocument()
  })

  it.each(['404', 'missing data'])(
    'shows menu-specific unavailability for %s while keeping navigation',
    async (reason) => {
      if (reason === '404')
        mockedGetRestaurantMenu.mockRejectedValue(new HttpStatusError(404))
      else mockedGetRestaurantMenu.mockResolvedValue(null)
      renderPage()
      expect(await screen.findByText('메뉴를 찾을 수 없어요.')).toBeVisible()
      expect(screen.getByRole('button', { name: '뒤로가기' })).toBeVisible()
      expect(screen.getByRole('button', { name: '예약하기' })).toBeVisible()
      expect(screen.queryByText('404 페이지')).not.toBeInTheDocument()
      expect(
        document.head.querySelector('meta[name="robots"]'),
      ).toHaveAttribute('content', 'noindex, nofollow')
    },
  )

  it('requests menu detail with route params', async () => {
    renderPage()

    await waitFor(() => {
      expect(mockedGetRestaurantMenu).toHaveBeenCalledWith({
        restaurantId: 10,
        menuId: 100,
      })
    })
  })

  it.each([0, 45])('shows the shared public photo count %i', async (count) => {
    const getPage = vi.fn().mockResolvedValue({
      photos: [],
      counts: { all: count, representative: count, menu: 0, review: 0 },
    })
    vi.mocked(getRestaurantPhotoDataSource).mockReturnValue({
      key: 'test',
      source: { getPage },
    })

    renderPage()

    expect(
      await screen.findByRole('tab', { name: `사진 ${count}` }),
    ).toBeInTheDocument()
    expect(getPage).toHaveBeenCalledWith(
      expect.objectContaining({
        restaurantId: 10,
        filter: 'all',
      }),
    )
    expect(getPage).toHaveBeenCalledTimes(1)
  })

  it('does not invent a photo count when its API request fails', async () => {
    renderPage()

    expect(await screen.findByRole('tab', { name: '사진' })).toBeInTheDocument()
  })

  it('keeps server prices while won conversion is unavailable and lets the user dismiss and reopen exchange guidance', async () => {
    renderPage()
    await screen.findByRole('heading', { name: '시오라멘' })
    const won = screen.getByRole('button', { name: '원화 ₩' })
    expect(won).toBeDisabled()
    fireEvent.click(won)
    expect(screen.getByRole('button', { name: '엔화 ¥' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByText('1,000')).toBeVisible()
    const information = screen.getByRole('button', { name: '환율 안내' })
    fireEvent.click(information)
    expect(
      screen.getByText('원화 가격은 매일 고시되는 환율을 기준으로 해요.'),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '환율 안내 닫기' }))
    expect(
      screen.queryByText('원화 가격은 매일 고시되는 환율을 기준으로 해요.'),
    ).not.toBeInTheDocument()
    fireEvent.click(information)
    expect(
      screen.getByText('원화 가격은 매일 고시되는 환율을 기준으로 해요.'),
    ).toBeVisible()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it.each(['detail', 'today'] as const)(
    'switches selected and other menu prices together from %s',
    async (source) => {
      mockLocationStore.state = { source }
      mockedGetRestaurantMenu.mockResolvedValue({
        ...selectedMenu,
        wonEstimate: {
          amount: 8429,
          appliedDate: '2026-12-14',
          quotedDate: '2026-12-14',
          krwPer100Jpy: 842.9,
        },
      })
      mockedGetRestaurantMenus.mockResolvedValue({
        ...restaurantMenus,
        menus: [
          {
            ...restaurantMenus.menus[0],
            wonEstimate: {
              amount: 9272,
              appliedDate: '2026-12-14',
              quotedDate: '2026-12-14',
              krwPer100Jpy: 842.9,
            },
          },
          restaurantMenus.menus[1],
        ],
      })
      renderPage()
      await screen.findByRole('heading', { name: '시오라멘' })
      await screen.findByRole('button', { name: /쇼유라멘/ })
      fireEvent.click(screen.getByRole('button', { name: '원화 ₩' }))
      expect(screen.getByRole('button', { name: '원화 ₩' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      expect(screen.getByText('8,429')).toBeVisible()
      expect(
        screen.getByRole('button', { name: /쇼유라멘/ }),
      ).toHaveTextContent('KRW9,272')
      expect(
        screen.getByRole('button', { name: /미소라멘/ }),
      ).toHaveTextContent('JPY1,200')
      fireEvent.click(screen.getByRole('button', { name: '엔화 ¥' }))
      expect(screen.getByText('1,000')).toBeVisible()
      expect(
        screen.getByRole('button', { name: /쇼유라멘/ }),
      ).toHaveTextContent('JPY1,100')
      expect(mockedGetRestaurantMenu).toHaveBeenCalledTimes(1)
    },
  )

  it('requests other menus excluding selected menu', async () => {
    renderPage()

    await waitFor(() => {
      expect(mockedGetRestaurantMenus).toHaveBeenCalledWith(
        expect.objectContaining({
          restaurantId: 10,
          excludeMenuId: 100,
          cursor: undefined,
          size: 10,
        }),
      )
    })
  })

  it('renders selected menu detail and other menus', async () => {
    renderPage()

    await screen.findByTestId('restaurant-menu-detail-page')
    expect(screen.queryByRole('main')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '시오라멘' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '다른 메뉴 2' })).toBeTruthy()
    expect(screen.getAllByText('대표')).toHaveLength(2)
    expect(screen.getByRole('button', { name: '예약하기' })).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: '다시 추천 받기' }),
    ).not.toBeInTheDocument()
  })

  it('keeps the selected menu visible while retrying the optional other-menu list', async () => {
    let resolveRetry!: (data: typeof restaurantMenus) => void
    mockedGetRestaurantMenus
      .mockRejectedValueOnce(new Error('other menus failed'))
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveRetry = resolve
        }),
      )

    renderPage()

    const retry = await screen.findByRole('button', {
      name: '메뉴 다시 불러오기',
    })
    expect(
      screen.getByRole('heading', { name: '시오라멘' }),
    ).toBeInTheDocument()
    fireEvent.click(retry)

    expect(
      await screen.findByRole('status', { name: '메뉴 목록 로딩 중' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '시오라멘' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '예약하기' })).toBeInTheDocument()
    expect(mockedGetRestaurantMenus).toHaveBeenCalledTimes(2)

    await act(async () => {
      resolveRetry(restaurantMenus)
    })

    expect(
      await screen.findByRole('button', { name: /쇼유라멘/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '시오라멘' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('status', { name: '메뉴 목록 로딩 중' }),
    ).not.toBeInTheDocument()
  })

  it('loads the next other menu page when the bottom sentinel enters the viewport', async () => {
    const { observe, triggerIntersect } = mockIntersectionObserver()

    mockedGetRestaurantMenus
      .mockResolvedValueOnce({
        ...restaurantMenus,
        nextCursor: 102,
        hasNext: true,
      })
      .mockResolvedValueOnce({
        menus: [
          {
            menuId: 103,
            name: '탄탄멘',
            description: '매콤한 탄탄멘',
            imageUrl: 'https://example.com/tantan.webp',
            currency: 'JPY',
            price: 1_300,
            main: false,
          },
        ],
        nextCursor: undefined,
        hasNext: false,
      })

    renderPage()

    const loadMore = await screen.findByTestId('restaurant-menu-load-more')

    await waitFor(() => {
      expect(observe).toHaveBeenCalledWith(loadMore)
    })

    triggerIntersect()

    await waitFor(() => {
      expect(mockedGetRestaurantMenus).toHaveBeenCalledWith(
        expect.objectContaining({
          restaurantId: 10,
          excludeMenuId: 100,
          cursor: 102,
          size: 10,
        }),
      )
    })
    expect(await screen.findByRole('button', { name: /탄탄멘/ })).toBeTruthy()
  })

  it('navigates to another menu detail when another menu is pressed', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: /쇼유라멘/ }))

    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/10/menus/101', {
      replace: true,
    })
  })

  it('keeps source state when moving to another menu detail', async () => {
    mockLocationStore.state = { source: 'today' }

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: /쇼유라멘/ }))

    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/10/menus/101', {
      replace: true,
      state: { source: 'today' },
    })
  })

  it('replaces another menu in the map flow so back returns to the map menu list', async () => {
    mockLocationStore.state = { source: 'map' }
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /쇼유라멘/ }))
    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/10/menus/101', {
      replace: true,
      state: { source: 'map' },
    })
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(mockNavigate).toHaveBeenLastCalledWith('/map', {
      replace: true,
      state: { mapRestaurantId: '10', activeTab: 'menu' },
    })
  })

  it('returns to the selected map restaurant tab instead of the standalone detail', async () => {
    mockLocationStore.state = { source: 'map' }
    renderPage()
    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))
    expect(mockNavigate).toHaveBeenCalledWith('/map', {
      replace: true,
      state: { mapRestaurantId: '10', activeTab: 'review' },
    })
  })

  it('resets scroll position on menu detail entry', () => {
    renderPage()

    expect(mockScrollTo).toHaveBeenCalledWith({ top: 0 })
  })

  it('uses the original menu-list history entry when opened from a restaurant', async () => {
    const previousState = window.history.state
    window.history.replaceState({ idx: 2 }, '')
    mockLocationStore.state = { source: 'detail' }
    try {
      renderPage()
      fireEvent.click(await screen.findByRole('button', { name: '뒤로가기' }))
      expect(mockNavigate).toHaveBeenLastCalledWith(-1)
    } finally {
      window.history.replaceState(previousState, '')
    }
  })

  it('returns directly to the menu list instead of another menu detail', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: '뒤로가기' }))
    expect(mockNavigate).toHaveBeenLastCalledWith('/restaurants/10', {
      replace: true,
      state: { activeTab: 'menu' },
    })
  })

  it('copies the current page link when share is pressed', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '공유하기' }))

    expect(mockClipboardWriteText).toHaveBeenCalledWith(
      `${window.location.origin}/restaurants/10/menus/100`,
    )
  })

  it('shows not found page for invalid menu id', () => {
    mockParams.menuId = 'unknown'

    renderPage()

    expect(screen.getByRole('heading', { name: '404 페이지' })).toBeTruthy()
  })

  it('moves to restaurant detail review tab from detail menu flow', async () => {
    mockLocationStore.state = { source: 'detail' }

    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))

    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/10', {
      state: { activeTab: 'review' },
    })
  })

  it('moves to restaurant detail photo tab from detail menu flow', async () => {
    mockLocationStore.state = { source: 'detail' }

    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: '사진' }))

    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/10', {
      state: { activeTab: 'photo' },
    })
  })

  it('moves to today restaurant review tab from today menu flow', async () => {
    mockLocationStore.state = { source: 'today' }

    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))

    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/today', {
      state: { activeTab: 'review', restaurantId: 10 },
    })
  })

  it('moves to today restaurant photo tab from today menu flow', async () => {
    mockLocationStore.state = { source: 'today' }

    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: '사진' }))

    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/today', {
      state: { activeTab: 'photo', restaurantId: 10 },
    })
  })

  it('renders menu ImageFallback when the image URL is missing', async () => {
    mockedGetRestaurantMenu.mockResolvedValue({
      ...selectedMenu,
      imageUrl: undefined,
    })

    const { container } = renderPage()

    expect(
      await screen.findByRole('heading', { name: '시오라멘' }),
    ).toBeInTheDocument()
    expect(
      container.querySelector('[data-slot="image-fallback"]'),
    ).toBeInTheDocument()
  })

  it('starts Kakao OAuth from the login bottom sheet with the menu path', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '예약하기' }))
    fireEvent.click(screen.getByRole('button', { name: '카카오로 로그인하기' }))

    expect(mockStartKakaoOAuth).toHaveBeenCalledWith(
      '/restaurants/10/menus/100',
    )
  })

  it('navigates to reservation page for authenticated reservation action', async () => {
    mockAuthStore.isAuthenticated = true

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '예약하기' }))

    expect(mockNavigate).toHaveBeenCalledWith(
      '/restaurants/10/reservations/new',
    )
  })

  it('forwards the reservation prefill for the same restaurant', async () => {
    mockAuthStore.isAuthenticated = true
    mockLocationStore.state = { source: 'detail', reservationPrefill }

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '예약하기' }))
    expect(mockNavigate).toHaveBeenLastCalledWith(
      '/restaurants/10/reservations/new',
      { state: { reservationPrefill } },
    )

    fireEvent.click(screen.getByRole('button', { name: /쇼유라멘/ }))
    expect(mockNavigate).toHaveBeenLastCalledWith('/restaurants/10/menus/101', {
      replace: true,
      state: { source: 'detail', reservationPrefill },
    })
  })

  it('opens login bottom sheet for unauthenticated like action', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '저장하기' }))

    expect(screen.getByRole('dialog', { name: '로그인 안내' })).toBeTruthy()
    expect(
      screen.queryByRole('heading', { name: '서비스를 준비하고 있어요.' }),
    ).not.toBeInTheDocument()
  })

  it('opens collection save entry without losing the menu return source', async () => {
    mockAuthStore.isAuthenticated = true
    mockLocationStore.state = { source: 'today' }

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '저장하기' }))

    expect(mockNavigate).toHaveBeenCalledWith(
      { pathname: '/restaurants/10/menus/100', search: '' },
      {
        replace: true,
        state: expect.objectContaining({
          source: 'today',
          collectionSaveRestaurantId: '10',
        }),
      },
    )
  })
})
