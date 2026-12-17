import { restaurantSummaryQueryOptions } from '@/features/restaurantDetail/queries/restaurantDetailQueryOptions'
import { recentRestaurantQueryKeys } from '@/features/recentRestaurants/queries/recentRestaurantQueries'
import {
  startAuthenticatedSession,
  clearAuthSession,
} from '@/shared/auth/authSession'
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { RestaurantPhotoRequest } from '@/features/restaurantDetail/types/restaurantPhoto'

const { mockPhotoDataSource } = vi.hoisted(() => ({
  mockPhotoDataSource: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/api/restaurantPhotoSource', () => ({
  getRestaurantPhotoDataSource: mockPhotoDataSource,
}))

import { restaurantMenusInfiniteQueryOptions } from '@/features/restaurantDetail/queries/restaurantDetailQueryOptions'
import { getRestaurantMenus } from '@/features/restaurantDetail/api/getRestaurantMenus'
import { getReviewPhotos } from '@/features/restaurantDetail/api/getReviewPhotos'
import { getRestaurantReviews } from '@/features/restaurantDetail/api/getRestaurantReviews'
import { getRestaurantStoreInformation } from '@/features/restaurantDetail/api/getRestaurantStoreInformation'
import { getRestaurantSummary } from '@/features/restaurantDetail/api/getRestaurantSummary'
import {
  getRestaurantMenuReturn,
  saveRestaurantMenuReturn,
} from '@/features/restaurantDetail/utils/restaurantDetailRoutes'
import { HttpStatusError } from '@/shared/api/apiError'
import { getVisitedReservations } from '@/features/review/api/getVisitedReservations'
import { RestaurantDetailPage } from '@/pages/restaurantDetail/RestaurantDetailPage'
import { mockIntersectionObserver } from '@/test/mockIntersectionObserver'

const { mockNavigate } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
}))
const { mockStartKakaoOAuth } = vi.hoisted(() => ({
  mockStartKakaoOAuth: vi.fn(),
}))
const { mockLocationStore } = vi.hoisted(() => ({
  mockLocationStore: {
    state: undefined as
      | {
          activeTab?: string
          menuReturnKey?: string
        }
      | undefined,
  },
}))
const { mockParams } = vi.hoisted(() => ({
  mockParams: {
    restaurantId: '10',
  },
}))
const { mockAuthStore } = vi.hoisted(() => ({
  mockAuthStore: {
    isAuthenticated: false,
  },
}))
const { mockRequestAnimationFrame, mockScrollTo } = vi.hoisted(() => ({
  mockRequestAnimationFrame: vi.fn((callback: FrameRequestCallback) => {
    callback(0)
    return 0
  }),
  mockScrollTo: vi.fn(),
}))
const { mockClipboardWriteText, mockShowToast, mockToastQueueClear } =
  vi.hoisted(() => ({
    mockClipboardWriteText: vi.fn(),
    mockShowToast: vi.fn(),
    mockToastQueueClear: vi.fn(),
  }))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useLocation: () => ({
      key: 'restaurant-detail-test',
      hash: '',
      pathname: '/restaurants/default',
      search: '',
      state: mockLocationStore.state,
    }),
    useNavigate: () => mockNavigate,
    useParams: () => ({ restaurantId: mockParams.restaurantId }),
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

vi.mock('@/features/restaurantDetail/api/getRestaurantSummary', () => ({
  getRestaurantSummary: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/hooks/useRestaurantSaveSummary', () => ({
  useRestaurantSaveSummary: () => ({ saveCount: 7, saved: false }),
}))
vi.mock(
  '@/features/restaurantDetail/api/getRestaurantStoreInformation',
  () => ({
    getRestaurantStoreInformation: vi.fn(),
  }),
)
vi.mock('@/features/restaurantDetail/api/getRestaurantMenus', () => ({
  getRestaurantMenus: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/api/getReviewPhotos', () => ({
  getReviewPhotos: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/api/getRestaurantReviews', () => ({
  getRestaurantReviews: vi.fn(),
}))
vi.mock('@/features/review/api/getVisitedReservations', () => ({
  getVisitedReservations: vi.fn(),
}))

const mockedGetRestaurantSummary = vi.mocked(getRestaurantSummary)
const mockedGetRestaurantStoreInformation = vi.mocked(
  getRestaurantStoreInformation,
)
const mockedGetRestaurantMenus = vi.mocked(getRestaurantMenus)
const mockedGetRestaurantReviews = vi.mocked(getRestaurantReviews)
const mockedGetVisitedReservations = vi.mocked(getVisitedReservations)

const restaurantSummary = {
  restaurantId: 10,
  name: '하시 스시',
  localName: 'HASHI SUSHI',
  rating: 4.7,
  reviewCount: 2,
  summary: '긴자에서 즐기는 오마카세',
  foodCategory: 'SUSHI',
  address: '도쿄도 주오구 긴자 1-1',
  thumbnailUrl: 'https://example.com/thumbnail.webp',
  imageUrls: ['https://example.com/restaurant.webp'],
  reservationFee: 4_000,
}

const restaurantStoreInformation = {
  restaurantId: 10,
  description: '긴자역 인근 스시 전문점입니다.',
  businessHours: [
    {
      dayOfWeek: 'MONDAY',
      openTime: '11:00',
      closeTime: '20:00',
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
  ],
  nextCursor: undefined,
  hasNext: false,
}

const restaurantReviews = {
  restaurantId: 10,
  averageRating: 4.5,
  reviewCount: 1,
  ratingDistribution: {
    five: 1,
    four: 0,
    three: 0,
    two: 0,
    one: 0,
  },
  reviews: [
    {
      reviewId: 200,
      writerNickname: '하시유저',
      rating: 5,
      content: '정말 맛있습니다.',
      keywords: ['친절해요'],
      previewImages: [
        { reviewImageId: 21, legacyUrl: 'https://example.com/review.webp' },
      ],
      imageCount: 1,
      createdAt: '2026-07-01T12:00:00',
    },
  ],
  nextCursor: undefined,
  hasNext: false,
}

const reviewPhotoDetail = {
  restaurantId: 10,
  reviewId: 200,
  reviewerNickname: '하시유저',
  content: '상세 리뷰 본문입니다.',
  selectedIndex: 1,
  photos: [
    { reviewImageId: 20, imageUrl: 'https://example.com/first.webp' },
    { reviewImageId: 21, imageUrl: 'https://example.com/full.webp' },
  ],
}

const renderPage = (
  queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  }),
) => {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <RestaurantDetailPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('RestaurantDetailPage', () => {
  it('invalidates account history only after the summary request has recorded the visit', async () => {
    startAuthenticatedSession('test-session', 777)
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const key = recentRestaurantQueryKeys.list()
    client.setQueryData(key, {
      pages: [{ content: [], hasNext: false }],
      pageParams: [null],
    })
    let complete!: (value: typeof restaurantSummary) => void
    mockedGetRestaurantSummary.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = resolve
        }),
    )
    try {
      const pending = client.fetchQuery(restaurantSummaryQueryOptions(10))
      expect(client.getQueryState(key)?.isInvalidated).toBe(false)
      complete(restaurantSummary)
      await pending
      expect(client.getQueryState(key)?.isInvalidated).toBe(true)
    } finally {
      clearAuthSession()
      client.clear()
    }
  })

  beforeEach(() => {
    mockPhotoDataSource.mockReturnValue({
      key: 'test',
      source: {
        getPage: vi.fn().mockResolvedValue({
          photos: [],
          counts: { all: 0, representative: 0, menu: 0, review: 0 },
        }),
      },
    })
    mockedGetRestaurantSummary.mockResolvedValue(restaurantSummary)
    mockedGetRestaurantStoreInformation.mockResolvedValue(
      restaurantStoreInformation,
    )
    mockedGetRestaurantMenus.mockResolvedValue(restaurantMenus)
    mockedGetRestaurantReviews.mockResolvedValue(restaurantReviews)
    mockedGetVisitedReservations.mockResolvedValue({
      content: [],
      hasNext: false,
      totalCount: 0,
    })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: mockClipboardWriteText,
      },
    })
    vi.stubGlobal('requestAnimationFrame', mockRequestAnimationFrame)
    vi.stubGlobal('scrollTo', mockScrollTo)
    mockIntersectionObserver()
  })

  afterEach(() => {
    cleanup()
    mockedGetRestaurantSummary.mockReset()
    mockedGetRestaurantStoreInformation.mockReset()
    mockedGetRestaurantMenus.mockReset()
    mockedGetRestaurantReviews.mockReset()
    vi.mocked(getReviewPhotos).mockReset()
    mockedGetVisitedReservations.mockReset()
    mockNavigate.mockClear()
    mockClipboardWriteText.mockClear()
    mockShowToast.mockClear()
    mockToastQueueClear.mockClear()
    mockRequestAnimationFrame.mockClear()
    mockScrollTo.mockClear()
    mockLocationStore.state = undefined
    mockParams.restaurantId = '10'
    mockAuthStore.isAuthenticated = false
    vi.unstubAllGlobals()
  })

  it.each(['pending', 'failed', 'different-success'] as const)(
    'keeps summary aggregateRating when reviews are %s',
    async (state) => {
      if (state === 'pending') {
        mockedGetRestaurantReviews.mockReturnValue(new Promise(() => {}))
      } else if (state === 'failed') {
        mockedGetRestaurantReviews.mockRejectedValue(
          new Error('reviews unavailable'),
        )
      }
      const readRating = () => {
        const schemas = Array.from(
          document.head.querySelectorAll('script[type="application/ld+json"]'),
        ).map((node) => JSON.parse(node.textContent ?? '{}'))
        return schemas.find((schema) => schema['@type'] === 'Restaurant')
          ?.aggregateRating
      }
      renderPage()
      await screen.findByRole('main')
      await waitFor(() =>
        expect(readRating()).toMatchObject({
          ratingValue: 4.7,
          reviewCount: 2,
        }),
      )
      fireEvent.click(screen.getByRole('tab', { name: /리뷰/ }))
      if (state === 'pending')
        await screen.findByRole('status', { name: '리뷰 목록 로딩 중' })
      if (state === 'failed')
        await screen.findByRole('button', { name: '리뷰 다시 불러오기' })
      if (state === 'different-success')
        await screen.findByText('정말 맛있습니다.')
      expect(readRating()).toMatchObject({ ratingValue: 4.7, reviewCount: 2 })
    },
  )

  it('renders restaurant detail from API responses without recommend again action', async () => {
    renderPage()

    await screen.findByRole('main')
    expect(screen.getByRole('heading', { name: '식당 상세 정보' })).toBeTruthy()
    expect(screen.getByText('하시 스시')).toBeInTheDocument()
    expect(screen.getByText('HASHI SUSHI')).toBeInTheDocument()
    expect(screen.getByText('예약금 4,000원')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '매장 정보' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByText('오시는 길')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '오시는 길' })).toHaveTextContent(
      '도쿄도 주오구 긴자 1-1',
    )
    expect(
      screen.queryByRole('img', { name: '지도 연동 전 위치 영역' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '다시 추천 받기' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '예약하기' })).toBeTruthy()
    expect(document.title).toBe('하시 스시 | 일본 맛집 정보·메뉴·예약 | HASHI')
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.hashi.kr/restaurants/10',
    )
  })

  it('renders ImageFallback when restaurant hero image fails to load', async () => {
    const { container } = renderPage()

    await screen.findByRole('main')

    const heroSlide = container.querySelector('[aria-label="식당 이미지 1"]')

    expect(
      heroSlide?.querySelector('[data-slot="image-fallback"]'),
    ).not.toBeInTheDocument()

    const heroImage = container.querySelector(
      '[aria-label="식당 이미지 1"] img',
    )
    expect(heroImage).toBeInTheDocument()

    fireEvent.error(heroImage as HTMLImageElement)

    expect(
      heroSlide?.querySelector('[data-slot="image-fallback"]'),
    ).toBeInTheDocument()
  })

  it('renders one hero ImageFallback when restaurant has no images', async () => {
    mockedGetRestaurantSummary.mockResolvedValue({
      ...restaurantSummary,
      imageUrls: [],
    })

    const { container } = renderPage()

    await screen.findByRole('main')

    expect(screen.getAllByLabelText(/식당 이미지 \d+/)).toHaveLength(1)
    expect(
      container.querySelector(
        '[aria-label="식당 이미지 1"] [data-slot="image-fallback"]',
      ),
    ).toBeInTheDocument()
  })

  it('renders ImageFallback when menu image fails to load', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: '메뉴' }))

    const menuButton = await screen.findByRole('button', { name: /시오라멘/ })

    expect(menuButton.querySelector('[data-slot="image-fallback"]')).toBeNull()

    const menuImage = menuButton.querySelector('img')
    expect(menuImage).toBeInTheDocument()

    fireEvent.error(menuImage as HTMLImageElement)

    expect(
      menuButton.querySelector('[data-slot="image-fallback"]'),
    ).toBeInTheDocument()
  })

  it('keeps restaurant detail visible and renders menu error state when menu request fails', async () => {
    mockedGetRestaurantMenus.mockRejectedValue(new Error('menu error'))

    renderPage()

    expect(await screen.findByText('하시 스시')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: '메뉴' }))

    expect(
      await screen.findByText('메뉴 정보를 불러오지 못했어요.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '메뉴 다시 불러오기' }),
    ).toBeTruthy()
  })

  it('loads the complete review photos from a review card', async () => {
    vi.mocked(getReviewPhotos).mockResolvedValue(reviewPhotoDetail)
    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))

    expect(await screen.findByText('하시유저')).toBeInTheDocument()
    expect(screen.getByText('정말 맛있습니다.')).toBeInTheDocument()
    expect(screen.getByLabelText('5점 리뷰 1개')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '리뷰 이미지 1' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '최신순' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(screen.getByRole('button', { name: /리뷰 이미지/ }))

    const viewer = await screen.findByRole('dialog', {
      name: '리뷰 이미지 상세보기',
    })
    expect(getReviewPhotos).toHaveBeenCalledWith(
      expect.objectContaining({
        restaurantId: 10,
        reviewId: 200,
        reviewImageId: 21,
      }),
    )
    expect(
      within(viewer).getByRole('status', { name: '2 / 2' }),
    ).toBeInTheDocument()
    expect(within(viewer).getByText('하시유저')).toBeInTheDocument()
    expect(
      within(viewer).getByText('상세 리뷰 본문입니다.'),
    ).toBeInTheDocument()
    expect(
      screen
        .getAllByTestId('review-image-viewer-image')[0]
        .querySelector('img'),
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: '리뷰 이미지 상세보기 닫기' }),
    )

    expect(
      screen.queryByRole('dialog', { name: '리뷰 이미지 상세보기' }),
    ).not.toBeInTheDocument()
  })

  it('shows a legacy review thumbnail without offering to open it', async () => {
    mockedGetRestaurantReviews.mockResolvedValue({
      ...restaurantReviews,
      reviews: [
        {
          ...restaurantReviews.reviews[0],
          previewImages: undefined,
          previewImageUrls: ['https://example.com/legacy.webp'],
        },
      ],
    })
    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))
    const panel = screen.getByRole('tabpanel', { name: '리뷰' })
    await within(panel).findByText('하시유저')

    expect(
      panel.querySelector('img[src="https://example.com/legacy.webp"]'),
    ).toBeInTheDocument()
    expect(
      within(panel).queryByRole('button', { name: /리뷰 이미지/ }),
    ).not.toBeInTheDocument()
    expect(getReviewPhotos).not.toHaveBeenCalled()
  })

  it('renders photo counts and filters through the configured data source', async () => {
    vi.mocked(getReviewPhotos).mockResolvedValue(reviewPhotoDetail)
    const getPage = vi.fn(async ({ filter }: RestaurantPhotoRequest) => ({
      photos:
        filter === 'menu'
          ? []
          : [
              {
                id: 'photo-1',
                thumbnailUrl: '/photo.jpg',
                imageUrl: '/photo.jpg',
                width: 800,
                height: 600,
                ...(filter === 'review' && {
                  review: { reviewId: 200, reviewImageId: 21 },
                }),
              },
            ],
      counts: { all: 1, representative: 1, menu: 0, review: 1 },
    }))
    mockPhotoDataSource.mockReturnValue({ key: 'test', source: { getPage } })
    renderPage()
    fireEvent.click(await screen.findByRole('tab', { name: /사진/ }))
    expect(
      await screen.findByRole('button', { name: '1번째 사진 보기' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /사진\s*1/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    fireEvent.click(screen.getByRole('button', { name: /리뷰사진/ }))
    fireEvent.click(
      await screen.findByRole('button', { name: '1번째 사진 보기' }),
    )
    const viewer = await screen.findByRole('dialog', {
      name: '리뷰 이미지 상세보기',
    })
    expect(getReviewPhotos).toHaveBeenCalledWith(
      expect.objectContaining({
        restaurantId: 10,
        reviewId: 200,
        reviewImageId: 21,
      }),
    )
    fireEvent.click(
      within(viewer).getByRole('button', { name: '리뷰 이미지 상세보기 닫기' }),
    )
    fireEvent.click(screen.getByRole('button', { name: /메뉴사진/ }))
    expect(await screen.findByText('등록된 사진이 없어요.')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /사진\s*1/ })).toBeInTheDocument()
  })

  it('keeps the last selected representative photo when a review response arrives late', async () => {
    let resolvePhotos!: (value: typeof reviewPhotoDetail) => void
    vi.mocked(getReviewPhotos).mockReturnValue(
      new Promise((resolve) => {
        resolvePhotos = resolve
      }),
    )
    mockPhotoDataSource.mockReturnValue({
      key: 'test',
      source: {
        getPage: vi.fn().mockResolvedValue({
          photos: [
            {
              id: 'review',
              thumbnailUrl: '/review.jpg',
              imageUrl: '/review.jpg',
              review: { reviewId: 200, reviewImageId: 21 },
            },
            {
              id: 'representative',
              thumbnailUrl: '/representative.jpg',
              imageUrl: '/representative.jpg',
            },
          ],
          counts: { all: 2, representative: 1, menu: 0, review: 1 },
        }),
      },
    })
    renderPage()
    fireEvent.click(await screen.findByRole('tab', { name: /사진/ }))
    fireEvent.click(
      await screen.findByRole('button', { name: '1번째 사진 보기' }),
    )
    await waitFor(() => expect(getReviewPhotos).toHaveBeenCalledOnce())
    const signal = vi.mocked(getReviewPhotos).mock.calls[0][0].signal
    fireEvent.click(screen.getByRole('button', { name: '2번째 사진 보기' }))
    await screen.findByRole('dialog', { name: '식당 사진 상세보기' })
    await act(async () => {
      resolvePhotos(reviewPhotoDetail)
    })
    await waitFor(() =>
      expect(
        screen.queryByText('리뷰 사진을 불러오고 있어요.'),
      ).not.toBeInTheDocument(),
    )
    expect(
      screen.queryByRole('dialog', { name: '리뷰 이미지 상세보기' }),
    ).not.toBeInTheDocument()
    expect(signal?.aborted).toBe(true)
    expect(mockShowToast).not.toHaveBeenCalled()
  })

  it('announces unavailable photos and refreshes thumbnails without resetting scroll', async () => {
    let unavailable = false
    const getPage = vi.fn(async () => ({
      photos: unavailable
        ? []
        : [
            {
              id: 'review',
              thumbnailUrl: '/review.jpg',
              imageUrl: '/review.jpg',
              review: { reviewId: 200, reviewImageId: 21 },
            },
          ],
      counts: {
        all: unavailable ? 0 : 1,
        representative: 0,
        menu: 0,
        review: unavailable ? 0 : 1,
      },
    }))
    mockPhotoDataSource.mockReturnValue({ key: 'test', source: { getPage } })
    vi.mocked(getReviewPhotos).mockRejectedValue(new HttpStatusError(404))
    renderPage()
    fireEvent.click(await screen.findByRole('tab', { name: /사진/ }))
    const thumbnail = await screen.findByRole('button', {
      name: '1번째 사진 보기',
    })
    mockScrollTo.mockClear()
    unavailable = true
    fireEvent.click(thumbnail)
    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith({
        children: '더 이상 볼 수 없는 사진이에요.',
      }),
    )
    expect(await screen.findByText('등록된 사진이 없어요.')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '1번째 사진 보기' }),
    ).not.toBeInTheDocument()
    expect(mockScrollTo).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mockShowToast).toHaveBeenCalledOnce()
  })

  it('refreshes review cards and the photo count after visiting photos then receiving a review photo 404', async () => {
    let unavailable = false
    mockPhotoDataSource.mockReturnValue({
      key: 'test',
      source: {
        getPage: vi.fn(async () => ({
          photos: unavailable
            ? []
            : [
                {
                  id: 'review',
                  thumbnailUrl: '/review.jpg',
                  imageUrl: '/review.jpg',
                  review: { reviewId: 200, reviewImageId: 21 },
                },
              ],
          counts: {
            all: unavailable ? 0 : 1,
            representative: 0,
            menu: 0,
            review: unavailable ? 0 : 1,
          },
        })),
      },
    })
    vi.mocked(getReviewPhotos).mockRejectedValue(new HttpStatusError(404))
    renderPage()
    fireEvent.click(await screen.findByRole('tab', { name: /사진/ }))
    await screen.findByRole('button', { name: '1번째 사진 보기' })
    expect(screen.getByRole('tab', { name: /사진\s*1/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: /리뷰/ }))
    const thumbnail = await screen.findByRole('button', { name: /리뷰 이미지/ })
    mockedGetRestaurantReviews.mockResolvedValue({
      ...restaurantReviews,
      reviews: [],
    })
    unavailable = true
    mockScrollTo.mockClear()
    fireEvent.click(thumbnail)
    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith({
        children: '더 이상 볼 수 없는 사진이에요.',
      }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /리뷰 이미지/ }),
      ).not.toBeInTheDocument(),
    )
    expect(mockScrollTo).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await screen.findByRole('tab', { name: /사진\s*0/ })
  })

  it('refetches reviews with selected sort option', async () => {
    renderPage()

    await screen.findByRole('main')
    expect(mockedGetRestaurantReviews).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('tab', { name: /리뷰/ }))
    await screen.findByText('하시유저')
    expect(mockedGetRestaurantReviews).toHaveBeenCalledWith(
      expect.objectContaining({ sort: 'latest' }),
    )

    mockedGetRestaurantReviews.mockClear()
    fireEvent.click(screen.getByRole('button', { name: '높은 평점 순' }))

    await waitFor(() => {
      expect(mockedGetRestaurantReviews).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: 'rating-high',
        }),
      )
    })

    mockedGetRestaurantReviews.mockClear()
    fireEvent.click(await screen.findByRole('button', { name: '낮은 평점 순' }))

    await waitFor(() => {
      expect(mockedGetRestaurantReviews).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: 'rating-low',
        }),
      )
    })
  })

  it('keeps the page visible and renders review list skeleton while review sort is loading', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))
    expect(await screen.findByText('하시유저')).toBeInTheDocument()

    mockedGetRestaurantReviews.mockReturnValue(
      new Promise<typeof restaurantReviews>(() => {
        // Keep the review sort request pending to assert the in-section skeleton.
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: '높은 평점 순' }))

    await waitFor(() => {
      expect(mockedGetRestaurantReviews).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: 'rating-high',
        }),
      )
    })
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '낮은 평점 순' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('status', { name: '리뷰 목록 로딩 중' }),
    ).toBeTruthy()
    expect(
      screen.queryByText('맛있는 예약을 준비하고 있어요.'),
    ).not.toBeInTheDocument()
  })

  it('navigates to menu detail when a menu item is pressed', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: '메뉴' }))
    fireEvent.click(await screen.findByRole('button', { name: /시오라멘/ }))

    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/10/menus/100', {
      state: { source: 'detail' },
    })
  })

  it('records the menu list scroll before opening a menu detail', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('tab', { name: '메뉴' }))
    const scroll = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(840)
    try {
      fireEvent.click(await screen.findByRole('button', { name: /시오라멘/ }))
      expect(mockNavigate).toHaveBeenCalledWith('/restaurants/default', {
        replace: true,
        state: { menuReturnKey: expect.any(String) },
      })
      const key = mockNavigate.mock.calls.find(
        ([path]) => path === '/restaurants/default',
      )?.[1]?.state?.menuReturnKey
      expect(getRestaurantMenuReturn(key)).toEqual({
        menuReturnScrollTop: 840,
        menuReturnPageCount: 1,
      })
    } finally {
      scroll.mockRestore()
    }
  })

  it('restores the previous menu list scroll after returning from menu detail', async () => {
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
    mockLocationStore.state = {
      menuReturnKey: saveRestaurantMenuReturn({
        menuReturnScrollTop: 840,
        menuReturnPageCount: 2,
      }),
    }
    renderPage(queryClient)
    await screen.findByRole('button', { name: /두 번째 페이지 메뉴/ })
    expect(screen.getByRole('button', { name: /시오라멘/ })).toBeInTheDocument()
    await waitFor(() =>
      expect(mockScrollTo).toHaveBeenCalledWith({
        top: 840,
        behavior: 'instant',
      }),
    )
  })

  it('reloads missing menu pages before returning to the saved offset', async () => {
    mockLocationStore.state = {
      menuReturnKey: saveRestaurantMenuReturn({
        menuReturnScrollTop: 460,
        menuReturnPageCount: 2,
      }),
    }
    let completeNextPage: ((value: typeof restaurantMenus) => void) | undefined
    mockedGetRestaurantMenus
      .mockResolvedValueOnce({
        ...restaurantMenus,
        hasNext: true,
        nextCursor: 100,
      })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            completeNextPage = resolve
          }),
      )
    renderPage()

    await screen.findByRole('button', { name: /시오라멘/ })
    expect(screen.getByRole('tab', { name: '메뉴' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await waitFor(() =>
      expect(mockedGetRestaurantMenus).toHaveBeenCalledWith(
        expect.objectContaining({ cursor: 100 }),
      ),
    )
    expect(mockScrollTo).not.toHaveBeenCalledWith({
      top: 460,
      behavior: 'instant',
    })
    completeNextPage?.({
      ...restaurantMenus,
      menus: [{ ...restaurantMenus.menus[0], menuId: 101, name: '미소라멘' }],
    })
    await screen.findByRole('button', { name: /미소라멘/ })
    expect(mockScrollTo).toHaveBeenCalledWith({ top: 460, behavior: 'instant' })
  })

  it('consumes menu return state without discarding the saved tab or other history state', async () => {
    mockLocationStore.state = {
      activeTab: 'review',
      menuReturnKey: saveRestaurantMenuReturn({
        menuReturnScrollTop: 460,
        menuReturnPageCount: 1,
      }),
    }
    renderPage()

    expect(
      await screen.findByRole('button', { name: /시오라멘/ }),
    ).toBeVisible()
    cleanup()
    mockScrollTo.mockClear()
    renderPage()
    expect(
      await screen.findByRole('tab', { name: /리뷰/, selected: true }),
    ).toBeVisible()
    expect(mockScrollTo).not.toHaveBeenCalledWith({
      top: 460,
      behavior: 'instant',
    })
  })

  it('uses route state to select the initial active tab', async () => {
    mockLocationStore.state = { activeTab: 'review' }

    renderPage()

    expect(await screen.findByRole('tab', { name: /리뷰/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('uses route state to select the initial photo tab', async () => {
    mockLocationStore.state = { activeTab: 'photo' }

    renderPage()

    expect(await screen.findByRole('tab', { name: /사진/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(await screen.findByText('등록된 사진이 없어요.')).toBeInTheDocument()
  })

  it('smoothly scrolls to the tab position when entering with an initial menu, photo, or review tab', async () => {
    mockLocationStore.state = { activeTab: 'photo' }

    renderPage()

    await screen.findByRole('tab', { name: /사진/ })

    expect(mockScrollTo).toHaveBeenCalledWith({
      top: expect.any(Number),
      behavior: 'smooth',
    })
  })

  it('does not run the initial tab scroll again after changing tabs manually', async () => {
    mockLocationStore.state = { activeTab: 'review' }

    renderPage()

    await screen.findByRole('tab', { name: /리뷰/ })
    expect(mockScrollTo).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('tab', { name: '메뉴' }))

    expect(mockScrollTo).toHaveBeenCalledTimes(2)
  })

  it('opens login bottom sheet for unauthenticated reservation action', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '예약하기' }))

    expect(screen.getByRole('dialog', { name: '로그인 안내' })).toBeTruthy()
    expect(mockNavigate).not.toHaveBeenCalledWith(
      '/restaurants/10/reservations/new',
    )
  })

  it('starts Kakao OAuth from the login bottom sheet with the detail path', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '예약하기' }))
    fireEvent.click(screen.getByRole('button', { name: '카카오로 로그인하기' }))

    expect(mockStartKakaoOAuth).toHaveBeenCalledWith('/restaurants/default')
  })

  it('navigates to reservation page for authenticated reservation action', async () => {
    mockAuthStore.isAuthenticated = true

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '예약하기' }))

    expect(mockNavigate).toHaveBeenCalledWith(
      '/restaurants/10/reservations/new',
    )
  })

  it('opens login bottom sheet for unauthenticated like action', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '저장하기' }))

    expect(screen.getByRole('dialog', { name: '로그인 안내' })).toBeTruthy()
    expect(
      screen.queryByRole('heading', { name: '서비스를 준비하고 있어요.' }),
    ).not.toBeInTheDocument()
  })

  it('opens collection save flow for authenticated like action', async () => {
    mockAuthStore.isAuthenticated = true

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '저장하기' }))

    expect(mockNavigate).toHaveBeenCalledWith(
      { pathname: '/restaurants/default', search: '' },
      {
        replace: true,
        state: expect.objectContaining({ collectionSaveRestaurantId: '10' }),
      },
    )
    expect(
      screen.queryByRole('heading', { name: '서비스를 준비하고 있어요.' }),
    ).not.toBeInTheDocument()
  })

  it('opens login bottom sheet for unauthenticated review write action', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))
    fireEvent.click(screen.getByRole('button', { name: '리뷰 작성하기' }))

    expect(screen.getByRole('dialog', { name: '로그인 안내' })).toBeTruthy()
    expect(mockedGetVisitedReservations).not.toHaveBeenCalled()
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

    renderPage()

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

  it('opens and closes review unavailable modal when no writable visited reservation exists', async () => {
    mockAuthStore.isAuthenticated = true

    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))
    fireEvent.click(screen.getByRole('button', { name: '리뷰 작성하기' }))

    expect(
      await screen.findByRole('heading', {
        name: '예약하고 리뷰를 남겨보세요!',
      }),
    ).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '확인' }))

    expect(
      screen.queryByRole('heading', { name: '예약하고 리뷰를 남겨보세요!' }),
    ).not.toBeInTheDocument()
  })

  it('does not navigate to review writing page when writable reservation ids are invalid', async () => {
    mockAuthStore.isAuthenticated = true
    mockedGetVisitedReservations.mockResolvedValue({
      content: [
        {
          reservationId: 23,
          reviewable: true,
        },
      ],
      hasNext: false,
      totalCount: 1,
    })

    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: /리뷰/ }))
    fireEvent.click(screen.getByRole('button', { name: '리뷰 작성하기' }))

    expect(
      await screen.findByRole('heading', {
        name: '예약하고 리뷰를 남겨보세요!',
      }),
    ).toBeTruthy()
    expect(mockNavigate).not.toHaveBeenCalledWith(
      expect.stringContaining('/reviews/new'),
    )
  })

  it('smoothly scrolls to the tab position for menu, photo, or review and to the top for info', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('tab', { name: '메뉴' }))
    fireEvent.click(screen.getByRole('tab', { name: /사진/ }))
    fireEvent.click(screen.getByRole('tab', { name: /리뷰/ }))
    fireEvent.click(screen.getByRole('tab', { name: '매장 정보' }))

    expect(mockScrollTo).toHaveBeenCalledTimes(4)
    expect(mockScrollTo).toHaveBeenNthCalledWith(1, {
      top: expect.any(Number),
      behavior: 'smooth',
    })
    expect(mockScrollTo).toHaveBeenNthCalledWith(2, {
      top: expect.any(Number),
      behavior: 'smooth',
    })
    expect(mockScrollTo).toHaveBeenNthCalledWith(3, {
      top: expect.any(Number),
      behavior: 'smooth',
    })
    expect(mockScrollTo).toHaveBeenNthCalledWith(4, {
      top: 0,
      behavior: 'smooth',
    })
  })

  it('copies the current page link when share is pressed', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '공유하기' }))

    expect(mockClipboardWriteText).toHaveBeenCalledWith(
      `${window.location.origin}/restaurants/10`,
    )
  })

  it('copies the restaurant name and shows a toast when name copy is pressed', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '식당명 복사' }))

    expect(mockClipboardWriteText).toHaveBeenCalledWith('하시 스시')
    await waitFor(() => {
      expect(mockToastQueueClear).toHaveBeenCalled()
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.objectContaining({
          children: '식당명이 복사되었어요',
          icon: expect.anything(),
        }),
      )
    })
  })

  it('renders not found page without requesting API when restaurant id is invalid', async () => {
    mockParams.restaurantId = 'default'

    renderPage()

    expect(
      await screen.findByRole('heading', { name: '404 페이지' }),
    ).toBeTruthy()
    expect(mockedGetRestaurantSummary).not.toHaveBeenCalled()
    expect(screen.getByRole('navigation')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '지도' }))
    expect(mockNavigate).toHaveBeenCalledWith('/map')
  })

  it('keeps bottom navigation when a restaurant summary returns 404', async () => {
    mockedGetRestaurantSummary.mockRejectedValue(new HttpStatusError(404))
    renderPage()
    expect(
      await screen.findByRole('heading', { name: '404 페이지' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '홈' }))
    expect(mockNavigate).toHaveBeenCalledWith('/')
  })
})
