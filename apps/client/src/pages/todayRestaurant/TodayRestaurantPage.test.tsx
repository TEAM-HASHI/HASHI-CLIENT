import {
  startAuthenticatedSession,
  clearAuthSession,
} from '@/shared/auth/authSession'
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { mockPhotoDataSource } = vi.hoisted(() => ({
  mockPhotoDataSource: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/api/restaurantPhotoSource', () => ({
  getRestaurantPhotoDataSource: mockPhotoDataSource,
}))

import { restaurantMenusInfiniteQueryOptions } from '@/features/restaurantDetail/queries/restaurantDetailQueryOptions'
import { getRestaurantMenus } from '@/features/restaurantDetail/api/getRestaurantMenus'
import { getRestaurantSummary } from '@/features/restaurantDetail/api/getRestaurantSummary'
import { getRandomRestaurantRecommendation } from '@/features/restaurantDetail/api/getRandomRestaurantRecommendation'
import { getRestaurantReviews } from '@/features/restaurantDetail/api/getRestaurantReviews'
import { getRestaurantStoreInformation } from '@/features/restaurantDetail/api/getRestaurantStoreInformation'
import { saveRestaurantMenuReturn } from '@/features/restaurantDetail/utils/restaurantDetailRoutes'
import { getVisitedReservations } from '@/features/review/api/getVisitedReservations'
import { TodayRestaurantPage } from '@/pages/todayRestaurant/TodayRestaurantPage'

const { mockNavigate } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
}))
const { mockStartKakaoOAuth } = vi.hoisted(() => ({
  mockStartKakaoOAuth: vi.fn(),
}))
const { mockLocationStore } = vi.hoisted(() => ({
  mockLocationStore: {
    search: '',
    state: undefined as
      | { activeTab?: string; restaurantId?: number; menuReturnKey?: string }
      | undefined,
  },
}))
const { mockAuthStore } = vi.hoisted(() => ({
  mockAuthStore: {
    isAuthenticated: false,
  },
}))
const { mockClipboardWriteText, mockShowToast, mockToastQueueClear } =
  vi.hoisted(() => ({
    mockClipboardWriteText: vi.fn(),
    mockShowToast: vi.fn(),
    mockToastQueueClear: vi.fn(),
  }))
const { mockExecCommand } = vi.hoisted(() => ({
  mockExecCommand: vi.fn(),
}))
const { mockRequestAnimationFrame, mockScrollTo } = vi.hoisted(() => ({
  mockRequestAnimationFrame: vi.fn((callback: FrameRequestCallback) => {
    callback(0)
    return 0
  }),
  mockScrollTo: vi.fn(),
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useLocation: () => ({
      hash: '',
      pathname: '/restaurants/today',
      search: mockLocationStore.search,
      state: mockLocationStore.state,
    }),
    useNavigate: () => mockNavigate,
  }
})

vi.mock('@/shared/hooks', () => ({
  useAuthStatus: () => ({
    isAuthenticated: mockAuthStore.isAuthenticated,
    status: mockAuthStore.isAuthenticated ? 'authenticated' : 'unauthenticated',
  }),
  useInfiniteScrollTrigger: () => vi.fn(),
}))

vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({
    startKakaoOAuth: mockStartKakaoOAuth,
  }),
}))

vi.mock('@hashi/hds-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@hashi/hds-ui')>()

  return {
    ...actual,
    showToast: mockShowToast,
    toastQueue: {
      ...actual.toastQueue,
      clear: mockToastQueueClear,
    },
  }
})

vi.mock(
  '@/features/restaurantDetail/api/getRandomRestaurantRecommendation',
  () => ({
    getRandomRestaurantRecommendation: vi.fn(),
  }),
)
vi.mock(
  '@/features/restaurantDetail/api/getRestaurantStoreInformation',
  () => ({
    getRestaurantStoreInformation: vi.fn(),
  }),
)
vi.mock('@/features/restaurantDetail/api/getRestaurantMenus', () => ({
  getRestaurantMenus: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/api/getRestaurantSummary', () => ({
  getRestaurantSummary: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/hooks/useRestaurantSaveSummary', () => ({
  useRestaurantSaveSummary: () => ({ saveCount: 7, saved: false }),
}))
vi.mock('@/features/restaurantDetail/api/getRestaurantReviews', () => ({
  getRestaurantReviews: vi.fn(),
}))
vi.mock('@/features/review/api/getVisitedReservations', () => ({
  getVisitedReservations: vi.fn(),
}))

const mockedGetRandomRestaurantRecommendation = vi.mocked(
  getRandomRestaurantRecommendation,
)
const mockedGetRestaurantStoreInformation = vi.mocked(
  getRestaurantStoreInformation,
)
const mockedGetRestaurantMenus = vi.mocked(getRestaurantMenus)
const mockedGetRestaurantReviews = vi.mocked(getRestaurantReviews)
const mockedGetVisitedReservations = vi.mocked(getVisitedReservations)

const todayRestaurantSummary = {
  restaurantId: 10,
  name: '야키니쿠 리키마루 이케부쿠로 히가시구치 텐',
  localName: '焼肉力丸 池袋東口店',
  rating: 3.8,
  reviewCount: 1,
  summary: '오사카 이케부쿠로에서 사랑받는 무제한 야키니쿠를 즐기세요.',
  foodCategory: 'YAKINIKU',
  address: '도쿄도 도시마구 남이케부쿠로 1-22-2',
  thumbnailUrl: 'https://example.com/today-thumbnail.webp',
  imageUrls: ['https://example.com/today-restaurant.webp'],
  reservationFee: 4_000,
}

const nextRestaurantSummary = {
  ...todayRestaurantSummary,
  restaurantId: 11,
  name: '하시 라멘',
  localName: 'HASHI RAMEN',
}

const restaurantStoreInformation = {
  restaurantId: 10,
  description: '오늘 추천된 식당입니다.',
  businessHours: [
    {
      dayOfWeek: 'MONDAY',
      openTime: '10:00',
      closeTime: '22:00',
      breakStart: undefined,
      breakEnd: undefined,
      closed: false,
    },
  ],
  priceRange: {
    currency: 'JPY',
    minPrice: 1_000,
    maxPrice: 3_000,
  },
}

const restaurantMenus = {
  menus: [
    {
      menuId: 100,
      name: '시오라멘',
      description: '담백한 소금 라멘',
      imageUrl: 'https://example.com/menu.webp',
      currency: 'JPY',
      price: 1_000,
      representative: true,
    },
    {
      menuId: 101,
      name: '미소라멘',
      description: '진한 미소 라멘',
      imageUrl: 'https://example.com/menu-2.webp',
      currency: 'JPY',
      price: 1_200,
      representative: false,
    },
  ],
  nextCursor: undefined,
  hasNext: false,
}

const restaurantReviews = {
  restaurantId: 10,
  averageRating: 3.8,
  reviewCount: 1,
  ratingDistribution: {
    five: 0,
    four: 1,
    three: 0,
    two: 0,
    one: 0,
  },
  reviews: [
    {
      reviewId: 200,
      writerNickname: '하시유저',
      rating: 4,
      content: '다시 가고 싶은 식당입니다.',
      keywords: ['음식이 빨리 나와요'],
      previewImageUrls: ['https://example.com/review.webp'],
      imageCount: 1,
      createdAt: '2026-07-01T12:00:00',
    },
  ],
  nextCursor: undefined,
  hasNext: false,
}

const renderTodayRestaurantPage = (
  queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
      queries: { retry: false },
    },
  }),
) => {
  return render(
    <QueryClientProvider client={queryClient}>
      <TodayRestaurantPage />
    </QueryClientProvider>,
  )
}

describe('TodayRestaurantPage', () => {
  beforeEach(() => {
    mockPhotoDataSource.mockReturnValue(null)
    mockedGetRandomRestaurantRecommendation.mockResolvedValue(
      todayRestaurantSummary,
    )
    vi.mocked(getRestaurantSummary).mockReset()
    mockedGetRestaurantStoreInformation.mockResolvedValue(
      restaurantStoreInformation,
    )
    mockedGetRestaurantMenus.mockResolvedValue(restaurantMenus)
    mockedGetRestaurantReviews.mockResolvedValue(restaurantReviews)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: mockClipboardWriteText,
      },
    })
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: mockExecCommand,
    })
    vi.stubGlobal('requestAnimationFrame', mockRequestAnimationFrame)
    vi.stubGlobal('scrollTo', mockScrollTo)
  })

  afterEach(() => {
    cleanup()
    clearAuthSession()
    mockedGetRandomRestaurantRecommendation.mockReset()
    mockedGetRestaurantStoreInformation.mockReset()
    mockedGetRestaurantMenus.mockReset()
    mockedGetRestaurantReviews.mockReset()
    mockedGetVisitedReservations.mockReset()
    mockNavigate.mockClear()
    mockClipboardWriteText.mockReset()
    mockShowToast.mockReset()
    mockToastQueueClear.mockReset()
    mockExecCommand.mockReset()
    mockRequestAnimationFrame.mockClear()
    mockScrollTo.mockClear()
    mockLocationStore.search = ''
    mockLocationStore.state = undefined
    mockAuthStore.isAuthenticated = false
    vi.unstubAllGlobals()
  })

  it('records the first and next recommendation through the existing summary request for a signed-in account', async () => {
    startAuthenticatedSession('session', 1)
    mockAuthStore.isAuthenticated = true
    vi.mocked(getRestaurantSummary).mockImplementation(async (id) =>
      id === 10 ? todayRestaurantSummary : nextRestaurantSummary,
    )
    mockedGetRandomRestaurantRecommendation
      .mockResolvedValueOnce(todayRestaurantSummary)
      .mockResolvedValueOnce(nextRestaurantSummary)
    renderTodayRestaurantPage()
    await screen.findByText(todayRestaurantSummary.name)
    await waitFor(() => expect(getRestaurantSummary).toHaveBeenCalledWith(10))
    fireEvent.click(screen.getByRole('button', { name: '다시 추천 받기' }))
    await waitFor(() => expect(getRestaurantSummary).toHaveBeenCalledWith(11))
  })

  it('renders today restaurant detail with recommend again action', async () => {
    const getBoundingClientRectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({
        bottom: 250,
        height: 50,
        left: 0,
        right: 393,
        top: 200,
        width: 393,
        x: 0,
        y: 200,
        toJSON: () => ({}),
      })

    renderTodayRestaurantPage()

    expect(
      await screen.findByTestId('restaurant-detail-fixed-header'),
    ).toBeInTheDocument()
    expect(
      screen.getByTestId('restaurant-detail-tab-sticky-container'),
    ).toHaveAttribute('data-fixed', 'false')
    expect(screen.getByRole('heading', { name: '오늘의 식당' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: '매장 정보' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByText('오시는 길')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '오시는 길' })).toHaveTextContent(
      '도쿄도 도시마구 남이케부쿠로 1-22-2',
    )
    expect(
      screen.queryByRole('img', { name: '지도 연동 전 위치 영역' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '다시 추천 받기' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '예약하기' })).toBeTruthy()

    getBoundingClientRectSpy.mockReturnValue({
      bottom: 125,
      height: 50,
      left: 0,
      right: 393,
      top: 75,
      width: 393,
      x: 0,
      y: 75,
      toJSON: () => ({}),
    })
    fireEvent.scroll(window)

    await waitFor(() => {
      expect(
        screen.getByTestId('restaurant-detail-tab-sticky-container'),
      ).toHaveAttribute('data-fixed', 'true')
    })
    getBoundingClientRectSpy.mockRestore()
  })

  it('restores the current restaurant menu scroll when returning from menu detail', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const firstPage = {
      ...restaurantMenus,
      menus: [restaurantMenus.menus[0]],
      hasNext: true,
      nextCursor: 100,
    }
    const secondPage = {
      ...restaurantMenus,
      menus: [
        {
          ...restaurantMenus.menus[0],
          menuId: 999,
          name: '두 번째 페이지 메뉴',
        },
      ],
      hasNext: false,
    }
    mockedGetRestaurantMenus.mockImplementation(async ({ cursor }) =>
      cursor === 100 ? secondPage : firstPage,
    )
    await queryClient.fetchInfiniteQuery({
      ...restaurantMenusInfiniteQueryOptions(10, 10),
      pages: 2,
    })
    vi.mocked(getRestaurantSummary).mockResolvedValue(todayRestaurantSummary)
    mockLocationStore.state = {
      restaurantId: 10,
      menuReturnKey: saveRestaurantMenuReturn({
        menuReturnScrollTop: 920,
        menuReturnPageCount: 2,
      }),
    }
    renderTodayRestaurantPage(queryClient)
    await screen.findByRole('button', { name: /두 번째 페이지 메뉴/ })
    expect(screen.getByRole('button', { name: /시오라멘/ })).toBeInTheDocument()
    await waitFor(() =>
      expect(mockScrollTo).toHaveBeenCalledWith({
        top: 920,
        behavior: 'instant',
      }),
    )
    expect(mockedGetRandomRestaurantRecommendation).not.toHaveBeenCalled()
  })

  it('navigates to menu detail with the today source', async () => {
    renderTodayRestaurantPage()

    fireEvent.click(await screen.findByRole('tab', { name: '메뉴' }))

    expect(screen.getByRole('tab', { name: '메뉴' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect((await screen.findAllByText('시오라멘'))[0]).toBeTruthy()

    fireEvent.click(screen.getAllByRole('button', { name: /시오라멘/ })[0])

    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/10/menus/100', {
      state: { source: 'today' },
    })
    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/today', {
      replace: true,
      state: { restaurantId: 10, menuReturnKey: expect.any(String) },
    })
  })

  it('navigates to review writing page when a writable visited reservation exists', async () => {
    mockAuthStore.isAuthenticated = true
    mockedGetVisitedReservations.mockResolvedValue({
      content: [
        {
          reservationId: 23,
          restaurantId: 10,
          reviewable: true,
        },
      ],
      hasNext: false,
      totalCount: 1,
    })

    renderTodayRestaurantPage()

    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))
    fireEvent.click(screen.getByRole('button', { name: '리뷰 작성하기' }))

    await waitFor(() => {
      expect(mockedGetVisitedReservations).toHaveBeenCalledWith({
        restaurantId: 10,
        reviewStatus: 'unreviewed',
        size: 1,
      })
      expect(mockNavigate).toHaveBeenCalledWith(
        '/restaurants/10/reviews/new?reservationId=23',
      )
    })
  })

  it('restores the original restaurant and its review tab after login', async () => {
    mockLocationStore.search = '?reviewRestaurantId=10'
    vi.mocked(getRestaurantSummary).mockResolvedValue(todayRestaurantSummary)
    renderTodayRestaurantPage()
    expect(await screen.findByRole('tab', { name: /리뷰/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(getRestaurantSummary).toHaveBeenCalledWith(10)
    expect(mockedGetRandomRestaurantRecommendation).not.toHaveBeenCalled()
  })

  it('uses route state to select the initial active tab', async () => {
    mockLocationStore.state = { activeTab: 'review' }

    renderTodayRestaurantPage()

    expect(await screen.findByRole('tab', { name: /리뷰/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('uses route state to select the initial photo tab', async () => {
    mockLocationStore.state = { activeTab: 'photo' }

    renderTodayRestaurantPage()

    expect(await screen.findByRole('tab', { name: '사진' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByText('등록된 사진이 없습니다.')).toBeInTheDocument()
  })

  it('starts Kakao OAuth from the login bottom sheet with the today path', async () => {
    renderTodayRestaurantPage()

    fireEvent.click(await screen.findByRole('button', { name: '예약하기' }))
    fireEvent.click(screen.getByRole('button', { name: '카카오로 로그인하기' }))

    expect(mockStartKakaoOAuth).toHaveBeenCalledWith('/restaurants/today')
  })

  it('navigates to reservation page for authenticated reservation action', async () => {
    mockAuthStore.isAuthenticated = true

    renderTodayRestaurantPage()

    fireEvent.click(await screen.findByRole('button', { name: '예약하기' }))

    expect(mockNavigate).toHaveBeenCalledWith(
      '/restaurants/10/reservations/new',
    )
  })

  it('restores the reselected restaurant and tab after leaving for collection creation', async () => {
    mockAuthStore.isAuthenticated = true
    mockedGetRandomRestaurantRecommendation
      .mockResolvedValueOnce(todayRestaurantSummary)
      .mockResolvedValueOnce(nextRestaurantSummary)
    const view = renderTodayRestaurantPage()
    fireEvent.click(
      await screen.findByRole('button', { name: '다시 추천 받기' }),
    )
    await screen.findByText('하시 라멘')
    fireEvent.click(screen.getByRole('tab', { name: /리뷰/ }))
    fireEvent.click(screen.getByRole('button', { name: '저장하기' }))
    const [, options] = mockNavigate.mock.calls.at(-1)!
    expect(options.state).toEqual(
      expect.objectContaining({
        restaurantId: 11,
        activeTab: 'review',
        collectionSaveRestaurantId: '11',
      }),
    )
    view.unmount()
    mockLocationStore.state = options.state
    vi.mocked(getRestaurantSummary).mockResolvedValue(nextRestaurantSummary)
    mockedGetRandomRestaurantRecommendation.mockClear()
    renderTodayRestaurantPage()
    expect(
      await screen.findByRole('heading', { name: '하시 라멘' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /리뷰/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(getRestaurantSummary).toHaveBeenCalledWith(11)
    expect(mockedGetRandomRestaurantRecommendation).not.toHaveBeenCalled()
  })

  it.each([
    { index: 3, destination: [-1] },
    { index: 0, destination: ['/', { replace: true }] },
    { index: undefined, destination: ['/', { replace: true }] },
  ])(
    'uses history index $index to choose the header back destination',
    async ({ index, destination }) => {
      const previousState = window.history.state
      window.history.replaceState({ idx: index }, '')
      try {
        renderTodayRestaurantPage()
        fireEvent.click(await screen.findByRole('button', { name: '뒤로가기' }))
        expect(mockNavigate).toHaveBeenLastCalledWith(...destination)
      } finally {
        window.history.replaceState(previousState, '')
      }
    },
  )

  it('preserves the restaurant and menu tab when recommending again fails', async () => {
    mockedGetRandomRestaurantRecommendation
      .mockResolvedValueOnce(todayRestaurantSummary)
      .mockRejectedValueOnce(new Error('offline'))
    renderTodayRestaurantPage()
    fireEvent.click(await screen.findByRole('tab', { name: '메뉴' }))
    const menu = await screen.findByRole('button', { name: /시오라멘/ })
    fireEvent.click(screen.getByRole('button', { name: '다시 추천 받기' }))
    await waitFor(() => expect(mockShowToast).toHaveBeenCalled())
    expect(menu).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '메뉴' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.getByRole('heading', { name: todayRestaurantSummary.name }),
    ).toBeInTheDocument()
  })

  it('gets another random recommendation excluding current restaurant when recommend again is pressed', async () => {
    mockedGetRandomRestaurantRecommendation
      .mockResolvedValueOnce(todayRestaurantSummary)
      .mockResolvedValueOnce(nextRestaurantSummary)

    renderTodayRestaurantPage()

    expect(
      await screen.findByText('야키니쿠 리키마루 이케부쿠로 히가시구치 텐'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: '메뉴' }))
    expect(screen.getByRole('tab', { name: '메뉴' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    fireEvent.click(screen.getByRole('button', { name: '다시 추천 받기' }))

    await waitFor(() => {
      expect(mockedGetRandomRestaurantRecommendation).toHaveBeenCalledWith({
        excludeRestaurantId: 10,
      })
    })
    expect(await screen.findByText('하시 라멘')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '매장 정보' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it.each(['매장 정보', '메뉴', '사진', '리뷰'])(
    'returns to store information after re-recommending from %s',
    async (tab) => {
      mockedGetRandomRestaurantRecommendation
        .mockResolvedValueOnce(todayRestaurantSummary)
        .mockResolvedValueOnce(nextRestaurantSummary)

      renderTodayRestaurantPage()
      fireEvent.click(
        await screen.findByRole('tab', { name: new RegExp(`^${tab}`) }),
      )
      fireEvent.click(screen.getByRole('button', { name: '다시 추천 받기' }))

      expect(
        await screen.findByRole('heading', { name: '하시 라멘' }),
      ).toBeInTheDocument()
      expect(screen.getByRole('tab', { name: '매장 정보' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
    },
  )

  it('copies the currently recommended restaurant detail link when share is pressed', async () => {
    renderTodayRestaurantPage()

    fireEvent.click(await screen.findByRole('button', { name: '공유하기' }))

    expect(mockClipboardWriteText).toHaveBeenCalledWith(
      `${window.location.origin}/restaurants/10`,
    )
  })

  it('copies the restaurant name from fallback selection when Clipboard API rejects', async () => {
    const selectedButtonText = document.createElement('button')
    selectedButtonText.textContent = '식당명 복사버튼'
    document.body.append(selectedButtonText)

    const range = document.createRange()
    range.selectNodeContents(selectedButtonText)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    mockClipboardWriteText.mockRejectedValue(new Error('not allowed'))
    mockExecCommand.mockImplementation(() => {
      expect(window.getSelection()?.toString()).toBe(
        '야키니쿠 리키마루 이케부쿠로 히가시구치 텐',
      )

      return true
    })

    renderTodayRestaurantPage()

    fireEvent.click(await screen.findByRole('button', { name: '식당명 복사' }))

    await waitFor(() => {
      expect(mockExecCommand).toHaveBeenCalledWith('copy')
    })
  })
})
