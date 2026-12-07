import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BrowserRouter,
  Link,
  MemoryRouter,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { SearchPage } from '@/pages/search/SearchPage'
import type { SearchRestaurant } from '@/pages/search/types'
import { mockIntersectionObserver } from '@/test/mockIntersectionObserver'
import { RECENT_SEARCH_KEYWORDS_STORAGE_KEY } from '@/pages/search/constants/searchFilters'
import { toastQueue } from '@hashi/hds-ui'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'

const {
  mockGetRestaurants,
  mockGetSearchKeywordRecommendations,
  mockStartKakaoOAuth,
} = vi.hoisted(() => ({
  mockStartKakaoOAuth: vi.fn(),
  mockGetRestaurants: vi.fn(),
  mockGetSearchKeywordRecommendations: vi.fn(),
}))

vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({ startKakaoOAuth: mockStartKakaoOAuth }),
}))

vi.mock('@/features/restaurantList/api/getRestaurants', () => ({
  getRestaurants: mockGetRestaurants,
}))

vi.mock('@/pages/search/api/getSearchKeywordRecommendations', () => ({
  getSearchKeywordRecommendations: mockGetSearchKeywordRecommendations,
}))

const searchRestaurantFixtures: SearchRestaurant[] = [
  {
    businessHours: '6/19 (금) 10:00~22:00',
    category: 'etc',
    id: 'akitori-musashi-1',
    keywords: ['아끼소바', '야끼소바', '오코노미야키'],
    name: '아키토리 무사시 제일은 여기까지 그러니 최대길이 이 정도로까지',
    popularity: 95,
    rating: 3.8,
    tag: '아끼소바',
  },
  {
    businessHours: '6/19 (금) 11:30~22:30',
    category: 'teppanGrill',
    id: 'yakisoba-kitchen-1',
    keywords: ['아끼소바', '야끼소바', '철판'],
    name: '긴자 야끼소바 키친',
    popularity: 90,
    rating: 4.6,
    tag: '아끼소바',
  },
  {
    businessHours: '6/19 (금) 12:00~22:00',
    category: 'sushiSashimi',
    id: 'sushi-haru-1',
    imageUrl: 'https://example.com/sushi-haru.jpg',
    keywords: ['스시', '사시미'],
    name: '스시 하루',
    popularity: 91,
    rating: 4.7,
    tag: '스시',
  },
]

const convertSearchRestaurantFixtureToSummary = (
  restaurant: SearchRestaurant,
) => {
  const fixtureIndex = searchRestaurantFixtures.findIndex(
    ({ id }) => id === restaurant.id,
  )

  return {
    restaurantId: fixtureIndex + 1,
    name: restaurant.name,
    rating: restaurant.rating,
    genre: restaurant.category,
    thumbnailUrl: restaurant.imageUrl,
    hashtags: [restaurant.tag],
    todayBusinessHour: {
      date: '2026-06-19',
      dayOfWeek: 'FRIDAY',
      openTime: restaurant.businessHours.match(/\d{2}:\d{2}/)?.[0],
      closeTime: restaurant.businessHours.match(/~(\d{2}:\d{2})/)?.[1],
      closed: false,
    },
  }
}

const renderSearchPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SearchPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const LocationState = () => {
  const location = useLocation()

  return <div data-testid="location-state">{location.search}</div>
}

afterEach(() => {
  cleanup()
  clearAuthSession()
  toastQueue.clear()
  vi.clearAllMocks()
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
  document.body.style.overflow = ''
  document.body.style.position = ''
  document.body.style.top = ''
  document.body.style.width = ''
  document.documentElement.style.overflow = ''
  vi.unstubAllGlobals()
})

it.each(['#', '#두 개', '   '])(
  'does not leave map search or store an invalid keyword: %s',
  async (keyword) => {
    mockGetRestaurants.mockClear()
    mockGetSearchKeywordRecommendations.mockResolvedValue([])
    localStorage.removeItem(RECENT_SEARCH_KEYWORDS_STORAGE_KEY)
    const user = userEvent.setup()
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter
          initialEntries={[
            { pathname: ROUTES.search, state: { source: 'map', keyword: '' } },
          ]}
        >
          <Routes>
            <Route path={ROUTES.search} element={<SearchPage />} />
            <Route path={ROUTES.map} element={<p>지도 복귀</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await user.type(screen.getByRole('searchbox'), `${keyword}{Enter}`)
    expect(screen.queryByText('지도 복귀')).not.toBeInTheDocument()
    expect(localStorage.getItem(RECENT_SEARCH_KEYWORDS_STORAGE_KEY)).toBeNull()
    expect(mockGetRestaurants).not.toHaveBeenCalled()
    cleanup()
    client.clear()
  },
)

it('limits map search input to 30 characters', async () => {
  mockGetSearchKeywordRecommendations.mockResolvedValue([])
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter
        initialEntries={[
          { pathname: ROUTES.search, state: { source: 'map', keyword: '' } },
        ]}
      >
        <SearchPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await user.type(screen.getByRole('searchbox'), '가'.repeat(31))
  expect(screen.getByRole('searchbox')).toHaveValue('가'.repeat(30))
  cleanup()
  client.clear()
})

it('returns a map search without fetching ordinary results and clears the draft with X', async () => {
  mockGetRestaurants.mockClear()
  mockGetSearchKeywordRecommendations.mockResolvedValue([])
  const user = userEvent.setup()
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const MapReturn = () => <output>{JSON.stringify(useLocation().state)}</output>
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={[
          {
            pathname: ROUTES.search,
            state: { source: 'map', keyword: '초밥' },
          },
        ]}
      >
        <Routes>
          <Route path={ROUTES.search} element={<SearchPage />} />
          <Route path={ROUTES.map} element={<MapReturn />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  expect(screen.getByRole('searchbox')).toHaveValue('초밥')
  await user.click(screen.getByRole('button', { name: '검색어 지우기' }))
  expect(screen.getByRole('searchbox')).toHaveValue('')
  await user.type(screen.getByRole('searchbox'), '#{Enter}')
  expect(screen.getByRole('searchbox')).toHaveValue('#')
  expect(mockGetRestaurants).not.toHaveBeenCalled()
  await user.clear(screen.getByRole('searchbox'))
  await user.type(screen.getByRole('searchbox'), '카페{Enter}')
  expect(screen.getByRole('status')).toHaveTextContent('카페')
  expect(mockGetRestaurants).not.toHaveBeenCalled()
  cleanup()
})

const renderSearchPageWithRoutes = (initialEntry: string = ROUTES.search) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path={ROUTES.search}
            element={
              <>
                <SearchPage />
                <LocationState />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const renderSearchPageWithHistory = (
  initialEntries: string[],
  initialIndex: number,
  initialKey = 'default',
) => {
  window.history.replaceState(
    { idx: 0, key: initialKey },
    '',
    initialEntries[0],
  )
  for (let index = 1; index <= initialIndex; index++) {
    window.history.pushState(
      { idx: index, key: `entry-${index}` },
      '',
      initialEntries[index],
    )
  }
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path={ROUTES.search} element={<SearchPage />} />
          <Route path={ROUTES.home} element={<p>홈 화면</p>} />
          <Route
            path="/previous"
            element={<Link to={ROUTES.search}>검색 화면 열기</Link>}
          />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>,
  )
}

describe('SearchPage', () => {
  beforeEach(() => {
    mockGetSearchKeywordRecommendations.mockResolvedValue(['아끼소바'])
    mockGetRestaurants.mockReset()
    mockGetRestaurants.mockImplementation(({ genre, keyword, sort }) => {
      const normalizedKeyword = keyword.trim().toLowerCase()
      const restaurants = searchRestaurantFixtures
        .filter((restaurant) => {
          const matchesKeyword = [
            restaurant.name,
            restaurant.tag,
            ...restaurant.keywords,
          ].some((value) => value.toLowerCase().includes(normalizedKeyword))

          return (
            matchesKeyword &&
            (genre === 'all' ||
              restaurant.category === genre ||
              (genre === 'sushi' && restaurant.category === 'sushiSashimi'))
          )
        })
        .sort((firstRestaurant, secondRestaurant) => {
          if (sort === 'popular') {
            return secondRestaurant.popularity - firstRestaurant.popularity
          }

          if (sort === 'rating') {
            return secondRestaurant.rating - firstRestaurant.rating
          }

          return 0
        })

      return Promise.resolve({
        hasNext: false,
        restaurants: restaurants.map(convertSearchRestaurantFixtureToSummary),
      })
    })
  })

  it('does not submit or store invalid hashtag searches, including direct URL entry', async () => {
    const user = userEvent.setup()
    renderSearchPageWithRoutes(`${ROUTES.search}?keyword=%23`)
    const input = screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' })
    expect(mockGetRestaurants).not.toHaveBeenCalled()
    await user.clear(input)
    await user.type(input, '#도쿄 라멘{Enter}')
    expect(mockGetRestaurants).not.toHaveBeenCalled()
    expect(
      window.localStorage.getItem('hashi:search:recent-keywords'),
    ).toBeNull()
    expect(input).toHaveValue('#도쿄 라멘')
  })

  it('keeps existing results during edits and resets filters only when a new search is submitted', async () => {
    const user = userEvent.setup()
    renderSearchPageWithRoutes(
      `${ROUTES.search}?keyword=스시&sort=rating&category=sushiSashimi`,
    )
    await screen.findByText('스시 하루')
    const input = screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' })
    await user.clear(input)
    await user.type(input, '야끼')
    expect(screen.getByText('스시 하루')).toBeInTheDocument()
    expect(mockGetRestaurants).toHaveBeenCalledTimes(1)
    await user.clear(input)
    await user.type(input, '아끼소바{Enter}')
    await waitFor(() =>
      expect(mockGetRestaurants).toHaveBeenLastCalledWith({
        keyword: '아끼소바',
        genre: 'all',
        size: 10,
      }),
    )
    expect(screen.getByTestId('location-state')).toHaveTextContent(
      '?keyword=%EC%95%84%EB%81%BC%EC%86%8C%EB%B0%94',
    )
  })

  it('clears the draft and applied conditions without searching, then uses default filters for the next search', async () => {
    const user = userEvent.setup()
    renderSearchPageWithRoutes(
      `${ROUTES.search}?keyword=スシ&sort=rating&category=sushiSashimi`,
    )
    await waitFor(() => expect(mockGetRestaurants).toHaveBeenCalled())
    const input = screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' })
    await user.clear(input)
    await user.type(input, '미제출 검색어')
    const requestCount = mockGetRestaurants.mock.calls.length
    await user.click(screen.getByRole('button', { name: '검색어 지우기' }))
    expect(input).toHaveValue('')
    expect(screen.getByTestId('location-state')).toHaveTextContent(/^$/)
    expect(
      screen.queryByRole('button', { name: '별점순' }),
    ).not.toBeInTheDocument()
    expect(
      await screen.findByRole('region', { name: '추천 검색어' }),
    ).toBeInTheDocument()
    expect(mockGetRestaurants).toHaveBeenCalledTimes(requestCount)

    await user.type(input, '스시')
    await user.keyboard('{Enter}')
    await waitFor(() => {
      expect(mockGetRestaurants).toHaveBeenLastCalledWith({
        genre: 'all',
        keyword: '스시',
        size: 10,
      })
    })
  })

  it('searches with a recommended keyword and stores it as recent keyword', async () => {
    const user = userEvent.setup()

    renderSearchPage()

    await user.click(await screen.findByRole('button', { name: '아끼소바' }))

    await waitFor(() => {
      expect(mockGetRestaurants).toHaveBeenCalledWith({
        genre: 'all',
        keyword: '아끼소바',
        size: 10,
      })
    })
    expect(window.localStorage.getItem('hashi:search:recent-keywords')).toBe(
      JSON.stringify(['아끼소바']),
    )
    expect(mockGetSearchKeywordRecommendations).toHaveBeenCalledTimes(1)
  })

  it('stores submitted search state in the URL and restores results from the URL', async () => {
    const user = userEvent.setup()

    renderSearchPageWithRoutes()

    await user.type(
      screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' }),
      '스시',
    )
    await user.keyboard('{Enter}')

    await waitFor(() => {
      expect(screen.getByTestId('location-state')).toHaveTextContent(
        '?keyword=%EC%8A%A4%EC%8B%9C',
      )
    })
    expect(await screen.findByText('스시 하루')).toBeInTheDocument()

    cleanup()
    vi.clearAllMocks()
    renderSearchPageWithRoutes(`${ROUTES.search}?keyword=스시`)

    expect(
      screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' }),
    ).toHaveValue('스시')
    expect(await screen.findByText('스시 하루')).toBeInTheDocument()
    expect(mockGetSearchKeywordRecommendations).not.toHaveBeenCalled()
  })

  it('synchronizes the search input when history changes between search URLs', async () => {
    const user = userEvent.setup()

    renderSearchPageWithHistory(
      [
        `${ROUTES.search}?keyword=%EC%8A%A4%EC%8B%9C`,
        `${ROUTES.search}?keyword=%EC%95%84%EB%81%BC%EC%86%8C%EB%B0%94`,
      ],
      1,
    )

    expect(
      screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' }),
    ).toHaveValue('아끼소바')
    expect(
      await screen.findByText(
        '아키토리 무사시 제일은 여기까지 그러니 최대길이 이 정도로까지',
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '뒤로가기' }))

    await waitFor(() => {
      expect(
        screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' }),
      ).toHaveValue('스시')
    })
    expect(await screen.findByText('스시 하루')).toBeInTheDocument()
  })

  it('keeps search usable when recent keyword storage is unavailable', async () => {
    const user = userEvent.setup()
    const getItemSpy = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('storage getItem unavailable')
      })
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('storage setItem unavailable')
      })

    renderSearchPage()

    await user.click(await screen.findByRole('button', { name: '아끼소바' }))

    expect(
      screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' }),
    ).toHaveValue('아끼소바')
    expect(
      await screen.findByText(
        '아키토리 무사시 제일은 여기까지 그러니 최대길이 이 정도로까지',
      ),
    ).toBeInTheDocument()

    getItemSpy.mockRestore()
    setItemSpy.mockRestore()
  })

  it('refetches restaurants with the applied sort filter', async () => {
    const user = userEvent.setup()

    renderSearchPage()

    await user.type(
      screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' }),
      '스시',
    )
    await user.keyboard('{Enter}')

    await waitFor(() => {
      expect(mockGetRestaurants).toHaveBeenCalledWith({
        genre: 'all',
        keyword: '스시',
        size: 10,
      })
    })

    await user.click(screen.getByRole('button', { name: '기본순' }))
    await user.click(screen.getByRole('button', { name: '별점순' }))
    await user.click(screen.getByRole('button', { name: '적용' }))

    await waitFor(() => {
      expect(mockGetRestaurants).toHaveBeenCalledWith({
        genre: 'all',
        keyword: '스시',
        size: 10,
        sort: 'rating',
      })
    })
  })

  it('refetches restaurants with the applied food category filter', async () => {
    const user = userEvent.setup()

    renderSearchPage()

    await user.type(
      screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' }),
      '스시',
    )
    await user.keyboard('{Enter}')

    await user.click(screen.getByRole('button', { name: '음식 장르 선택' }))
    await user.click(screen.getByRole('button', { name: '스시/사시미류' }))
    await user.click(screen.getByRole('button', { name: '적용' }))

    await waitFor(() => {
      expect(mockGetRestaurants).toHaveBeenCalledWith({
        genre: 'sushi',
        keyword: '스시',
        size: 10,
      })
    })
  })

  it('keeps loaded results after a next-page failure and retries only the failed cursor', async () => {
    const user = userEvent.setup()
    const { triggerAllIntersects } = mockIntersectionObserver()
    const first = convertSearchRestaurantFixtureToSummary(
      searchRestaurantFixtures[0],
    )
    const next = convertSearchRestaurantFixtureToSummary(
      searchRestaurantFixtures[2],
    )
    let resolveRetry!: (value: unknown) => void
    mockGetRestaurants
      .mockResolvedValueOnce({
        restaurants: [first],
        hasNext: true,
        nextCursor: 'next',
      })
      .mockRejectedValueOnce(new Error('next page failed'))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRetry = resolve
          }),
      )
    renderSearchPageWithRoutes(`${ROUTES.search}?keyword=%23가성비`)
    await screen.findByText(first.name)
    triggerAllIntersects()
    await screen.findByRole('button', { name: '다시 시도' })
    expect(screen.getByText(first.name)).toBeInTheDocument()
    triggerAllIntersects()
    expect(mockGetRestaurants).toHaveBeenCalledTimes(2)

    await user.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(screen.getByText(first.name)).toBeInTheDocument()
    expect(mockGetRestaurants).toHaveBeenLastCalledWith(
      expect.objectContaining({ keyword: '#가성비', cursor: 'next' }),
    )
    triggerAllIntersects()
    expect(mockGetRestaurants).toHaveBeenCalledTimes(3)
    resolveRetry({ restaurants: [next], hasNext: false })
    expect(await screen.findByText(next.name)).toBeInTheDocument()
    expect(screen.getByText(first.name)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '다시 시도' }),
    ).not.toBeInTheDocument()
    expect(mockGetRestaurants).toHaveBeenCalledTimes(3)
  })

  it('does not request the same next restaurant page twice when the sentinel intersects repeatedly in one render cycle', async () => {
    const { IntersectionObserverMock, triggerIntersect } =
      mockIntersectionObserver()
    const user = userEvent.setup()

    mockGetRestaurants
      .mockResolvedValueOnce({
        hasNext: true,
        nextCursor: 'next-search-cursor',
        restaurants: [
          convertSearchRestaurantFixtureToSummary(searchRestaurantFixtures[0]),
        ],
      })
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            window.setTimeout(() => {
              resolve({
                hasNext: false,
                restaurants: [
                  convertSearchRestaurantFixtureToSummary(
                    searchRestaurantFixtures[1],
                  ),
                ],
              })
            }, 10)
          }),
      )

    renderSearchPage()

    await user.type(
      screen.getByRole('searchbox', { name: '식당 또는 메뉴 검색' }),
      '아끼소바',
    )
    await user.keyboard('{Enter}')

    expect(
      await screen.findByText(searchRestaurantFixtures[0].name),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(IntersectionObserverMock).toHaveBeenCalled()
    })

    triggerIntersect()
    triggerIntersect()

    await waitFor(() => {
      expect(mockGetRestaurants).toHaveBeenCalledTimes(2)
    })
    expect(mockGetRestaurants).toHaveBeenNthCalledWith(2, {
      cursor: 'next-search-cursor',
      genre: 'all',
      keyword: '아끼소바',
      size: 10,
    })
  })
})

it.each([false, true])(
  'offers the existing reservation flow from empty results (authenticated: %s)',
  async (authenticated) => {
    if (authenticated) startAuthenticatedSession('test-token', 1)
    mockGetRestaurants.mockResolvedValue({ restaurants: [], hasNext: false })
    mockGetSearchKeywordRecommendations.mockResolvedValue([])
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/search?keyword=없는식당']}>
          <Routes>
            <Route path={ROUTES.search} element={<SearchPage />} />
            <Route
              path={ROUTES.anywhereReservation}
              element={<p>어디든 예약 화면</p>}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(
      await screen.findByRole('heading', {
        name: '찾는 식당이 검색되지 않나요?',
      }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '어디든 예약 요청' }))
    if (authenticated) {
      expect(screen.getByText('어디든 예약 화면')).toBeInTheDocument()
    } else {
      expect(
        screen.getByRole('dialog', { name: '로그인 안내' }),
      ).toBeInTheDocument()
      await user.click(
        screen.getByRole('button', { name: '카카오로 로그인하기' }),
      )
      expect(mockStartKakaoOAuth).toHaveBeenCalledWith(
        ROUTES.anywhereReservation,
      )
      expect(screen.getByRole('searchbox')).toHaveValue('없는식당')
    }
    client.clear()
  },
)

it('deletes a recent keyword without searching and persists it independently of recommendations', async () => {
  localStorage.setItem(
    RECENT_SEARCH_KEYWORDS_STORAGE_KEY,
    JSON.stringify(['라멘', '스시']),
  )
  mockGetSearchKeywordRecommendations.mockResolvedValue(['라멘'])
  mockGetRestaurants.mockClear()
  const user = userEvent.setup()
  const view = renderSearchPage()
  await screen.findByRole('button', { name: '라멘 삭제' })
  await user.click(screen.getByRole('button', { name: '라멘 삭제' }))
  expect(localStorage.getItem(RECENT_SEARCH_KEYWORDS_STORAGE_KEY)).toBe(
    JSON.stringify(['스시']),
  )
  expect(
    screen.queryByRole('button', { name: '라멘 삭제' }),
  ).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '라멘' })).toBeInTheDocument()
  expect(screen.getByRole('searchbox')).toHaveValue('')
  expect(mockGetRestaurants).not.toHaveBeenCalled()
  view.unmount()
  renderSearchPage()
  expect(
    screen.queryByRole('button', { name: '라멘 삭제' }),
  ).not.toBeInTheDocument()
  await user.click(
    screen.getByRole('button', { name: '최근 검색어 전체 삭제' }),
  )
  expect(
    screen.queryByRole('heading', { name: '최근 검색어' }),
  ).not.toBeInTheDocument()
  expect(
    screen.getByRole('heading', { name: '추천 검색어' }),
  ).toBeInTheDocument()
  expect(localStorage.getItem(RECENT_SEARCH_KEYWORDS_STORAGE_KEY)).toBe('[]')
})

it.each(['search', 'clear', 'reload'])(
  'returns home without previous app history after %s',
  async (step) => {
    mockGetSearchKeywordRecommendations.mockResolvedValue([])
    mockGetRestaurants.mockResolvedValue({ restaurants: [], hasNext: false })
    const user = userEvent.setup()
    renderSearchPageWithHistory(
      [ROUTES.search],
      0,
      step === 'reload' ? 'restored-search' : 'default',
    )
    if (step !== 'reload') {
      await user.type(screen.getByRole('searchbox'), '야키토리{Enter}')
      expect(window.history.state.idx).toBe(0)
      expect(window.history.state.key).not.toBe('default')
      if (step === 'clear')
        await user.click(screen.getByRole('button', { name: '검색어 지우기' }))
    }
    await user.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(await screen.findByText('홈 화면')).toBeInTheDocument()
  },
)

it('returns to the previous app page after entering search and replacing its query', async () => {
  mockGetSearchKeywordRecommendations.mockResolvedValue([])
  mockGetRestaurants.mockResolvedValue({ restaurants: [], hasNext: false })
  const user = userEvent.setup()
  renderSearchPageWithHistory(['/previous'], 0)
  await user.click(screen.getByRole('link', { name: '검색 화면 열기' }))
  await user.type(screen.getByRole('searchbox'), '스시{Enter}')
  expect(window.history.state.idx).toBe(1)
  await user.click(screen.getByRole('button', { name: '뒤로가기' }))
  expect(
    await screen.findByRole('link', { name: '검색 화면 열기' }),
  ).toBeInTheDocument()
})
