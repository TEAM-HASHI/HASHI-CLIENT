import {
  cleanup,
  act,
  fireEvent,
  render as renderComponent,
  screen,
  within,
  waitFor,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps, PropsWithChildren, ReactElement } from 'react'
import { Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { useMap } from '@vis.gl/react-google-maps'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MapPage } from '@/pages/map/MapPage'
import { dispatchNativeBack } from '@/shared/navigation/nativeNavigation'
import { getMapRegions } from '@/pages/map/api/getMapRegions'
import { getMapRestaurants } from '@/pages/map/api/getMapRestaurants'
import { getMapRestaurantLocation } from '@/pages/map/api/getMapRestaurantLocation'
import { getRestaurantMenus } from '@/features/restaurantDetail/api/getRestaurantMenus'
import { getRestaurantReviews } from '@/features/restaurantDetail/api/getRestaurantReviews'
import type { MapRestaurantPage } from '@/pages/map/api/mapApiTypes'
import {
  createMapLocationFixture,
  createMapPageFixture,
  createMapStoreFixture,
  createMapSummaryFixture,
  mapRegionsFixture,
} from '@/pages/map/__tests__/mapApiFixtures'
import { ApiError, HttpStatusError } from '@/shared/api/apiError'
import { ToastRegion, toastQueue } from '@hashi/hds-ui'
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  clearMapSession,
  writeMapSession,
  persistMapSessionForOAuth,
} from '@/pages/map/utils/mapSession'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'
import { getVisitedReservations } from '@/features/review/api/getVisitedReservations'
import { getRestaurantMain } from '@/features/restaurantDetail/api/getRestaurantMain'
import { RestaurantReservationNewPage } from '@/pages/restaurantReservationNew/RestaurantReservationNewPage'
import { ReviewReportPage } from '@/pages/reviewReport/ReviewReportPage'

vi.mock('@/pages/reviewReport/api/reportReview', () => ({
  reportReview: vi.fn(async () => 'submitted'),
}))

const { mockStartKakaoOAuth } = vi.hoisted(() => ({
  mockStartKakaoOAuth: vi.fn(),
}))
vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({ startKakaoOAuth: mockStartKakaoOAuth }),
}))

vi.mock('@/pages/map/api/getMapRegions', () => ({ getMapRegions: vi.fn() }))
vi.mock('@/features/collection/api/getCollections', () => ({
  getCollections: vi.fn(async () => ({ collections: [], hasNext: false })),
}))
vi.mock('@/features/review/api/getVisitedReservations', () => ({
  getVisitedReservations: vi.fn(),
}))
vi.mock('@/features/collection/api/getRestaurantSaves', () => ({
  getRestaurantSaveCounts: vi.fn(async () => ({})),
  getMyRestaurantSaves: vi.fn(async () => ({})),
}))
vi.mock('@/pages/map/api/getMapRestaurants', () => ({
  getMapRestaurants: vi.fn(),
}))
vi.mock('@/pages/map/api/getMapRestaurantLocation', () => ({
  getMapRestaurantLocation: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/api/getRestaurantSummary', () => ({
  getRestaurantSummary: vi.fn(async (id: number) =>
    createMapSummaryFixture(id),
  ),
}))
vi.mock(
  '@/features/restaurantDetail/api/getRestaurantStoreInformation',
  () => ({
    getRestaurantStoreInformation: vi.fn(async (id: number) =>
      createMapStoreFixture(id),
    ),
  }),
)
vi.mock('@/features/restaurantDetail/api/getRestaurantMenus', () => ({
  getRestaurantMenus: vi.fn(async () => ({ menus: [], hasNext: false })),
}))
vi.mock('@/features/restaurantDetail/api/getRestaurantReviews', () => ({
  getRestaurantReviews: vi.fn(async () => ({
    averageRating: 4.5,
    reviewCount: 0,
    reviews: [],
    hasNext: false,
  })),
}))
vi.mock('@/features/restaurantDetail/api/getRestaurantMain', () => ({
  getRestaurantMain: vi.fn(),
}))
vi.mock('@/features/restaurantDetail/api/getRestaurantMenu', () => ({
  getRestaurantMenu: vi.fn(),
}))
vi.mock(
  '@/features/restaurantDetail/api/getRandomRestaurantRecommendation',
  () => ({ getRandomRestaurantRecommendation: vi.fn() }),
)

const render = (ui: ReactElement) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return renderComponent(ui, {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}

const mapView = ({
  initialEntries,
  showToasts = false,
}: {
  initialEntries?: ComponentProps<typeof MemoryRouter>['initialEntries']
  showToasts?: boolean
} = {}) => (
  <MemoryRouter initialEntries={initialEntries}>
    <MapPage />
    {showToasts && <ToastRegion />}
  </MemoryRouter>
)

// Only the external Google SDK is replaced; page state, markers and panels stay real.
type SdkMap = NonNullable<ReturnType<typeof useMap>>
const sdkState = vi.hoisted(() => ({
  status: 'LOADED',
  map: null as SdkMap | null,
  onIdle: undefined as ((event: { map: SdkMap }) => void) | undefined,
}))
vi.mock('@vis.gl/react-google-maps', () => ({
  APIProvider: ({ children }: PropsWithChildren) => children,
  Map: ({
    children,
    onIdle,
  }: PropsWithChildren<{ onIdle: typeof sdkState.onIdle }>) => {
    sdkState.onIdle = onIdle
    return children
  },
  AdvancedMarker: ({ children }: PropsWithChildren) => children,
  useApiLoadingStatus: () => sdkState.status,
  APILoadingStatus: {
    LOADED: 'LOADED',
    FAILED: 'FAILED',
    AUTH_FAILURE: 'AUTH_FAILURE',
  },
  useMap: () => sdkState.map,
}))

beforeEach(() => {
  clearAuthSession()
  vi.mocked(getVisitedReservations).mockReset()
  vi.mocked(getRestaurantReviews).mockReset().mockResolvedValue({
    averageRating: 4.5,
    reviewCount: 0,
    reviews: [],
    hasNext: false,
  })
  vi.mocked(getRestaurantMenus)
    .mockReset()
    .mockResolvedValue({ menus: [], hasNext: false })
  vi.mocked(getMapRegions).mockReset().mockResolvedValue(mapRegionsFixture)
  vi.mocked(getMapRestaurants)
    .mockReset()
    .mockImplementation(async (request) => createMapPageFixture(request))
  vi.mocked(getMapRestaurantLocation)
    .mockReset()
    .mockImplementation(async (id) => createMapLocationFixture(id))
  sdkState.status = 'LOADED'
  sdkState.map = null
  sdkState.onIdle = undefined
  clearMapSession()
  vi.stubEnv('VITE_GOOGLE_MAPS_API_KEY', 'test-key')
  vi.stubEnv('VITE_GOOGLE_MAPS_MAP_ID', 'DEMO_MAP_ID')
  // jsdom has no layout; keep the real DragPanel and supply its measured container.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 393,
    bottom: 768,
    width: 393,
    height: 768,
    toJSON: () => ({}),
  })
})
afterEach(() => {
  cleanup()
  toastQueue.clear()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('MapPage API integration', () => {
  it('왼쪽 초기화는 검색·필터·정렬과 로그인 복원 이력을 지우고 최초 지역 클러스터로 돌아간다', async () => {
    const cafe = createMapPageFixture({
      ...mapRegionsFixture.initialBounds,
      placeType: 'cafe',
      sort: 'rating',
    }).restaurants[0]
    writeMapSession({
      conditions: {
        keyword: cafe.name,
        category: 'cafe',
        areaCode: cafe.areaCode,
        sort: 'rating',
      },
      camera: {
        center: cafe.position,
        zoom: 14,
        minZoom: 11,
        bounds: mapRegionsFixture.initialBounds,
      },
      searchBounds: mapRegionsFixture.initialBounds,
      selectedId: null,
      stage: 'normal',
      detailStage: 'normal',
      isExploring: true,
    })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <MapPage />
      </MemoryRouter>,
    )
    await screen.findByRole('list', { name: '식당 검색 결과' })
    expect(screen.getByRole('searchbox')).toHaveValue(cafe.name)
    persistMapSessionForOAuth()
    expect(
      window.sessionStorage.getItem('hashi:map:oauth-resume:v1'),
    ).not.toBeNull()
    await user.click(screen.getByRole('button', { name: '전체 지역 보기' }))
    await waitFor(() =>
      expect(vi.mocked(getMapRestaurants).mock.calls.at(-1)?.[0]).toEqual({
        ...mapRegionsFixture.initialBounds,
        sort: 'recommend',
      }),
    )
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(screen.getByRole('button', { name: '전체' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: '정렬: 추천순' })).toBeVisible()
    expect(
      await screen.findByRole('button', { name: '우에노 식당 보기' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: '전체 지역 보기' }),
    ).not.toBeInTheDocument()
    expect(
      window.sessionStorage.getItem('hashi:map:oauth-resume:v1'),
    ).toBeNull()
  })

  it('returns a remounted fullscreen restaurant detail to normal on a tiny viewport', async () => {
    const rect = document.body.getBoundingClientRect()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      ...rect,
      height: 300,
      bottom: 300,
    })
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(300)
    const user = userEvent.setup()
    render(mapView())
    await user.click(
      await screen.findByRole('link', {
        name: '코코네 돈카츠 신도심점 상세 보기',
      }),
    )
    await user.click(
      screen.getByRole('slider', { name: '식당 상세 높이 조절' }),
    )
    await user.keyboard('{End}')
    const dialog = await screen.findByRole('dialog', {
      name: '코코네 돈카츠 신도심점 전체 상세',
    })
    const handle = within(dialog).getByLabelText('식당 상세 높이 조절')
    expect(handle).not.toBeVisible()
    fireEvent.wheel(within(dialog).getByRole('tablist'), { deltaY: -80 })
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole('slider', { name: '식당 상세 높이 조절' }),
    ).toBeVisible()
    expect(
      screen.getByRole('region', { name: '선택한 식당 요약' }),
    ).toBeVisible()
  })

  it.each([false, true])(
    'keeps normal results below maximum on a short viewport (filtered: %s)',
    async (filtered) => {
      const available = 316
      const rect = document.body.getBoundingClientRect()
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        ...rect,
        height: available,
        bottom: available,
      })
      vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(available)
      const user = userEvent.setup()
      render(
        <MemoryRouter>
          <MapPage />
        </MemoryRouter>,
      )
      await screen.findByRole('list', { name: '식당 검색 결과' })
      if (filtered)
        await user.click(screen.getByRole('button', { name: '카페' }))
      await screen.findByRole('list', { name: '식당 검색 결과' })
      const handle = screen.getByRole('slider', { name: '식당 목록 높이 조절' })
      const normal = Number(handle.getAttribute('aria-valuenow'))
      const maximum = Number(handle.getAttribute('aria-valuemax'))
      expect(normal).toBeGreaterThan(
        Number(handle.getAttribute('aria-valuemin')),
      )
      expect(normal).toBeLessThan(maximum)
      expect(available - normal).toBeGreaterThanOrEqual(normal)
      handle.focus()
      await user.keyboard('{End}')
      expect(Number(handle.getAttribute('aria-valuenow'))).toBe(maximum)
      await user.keyboard('{ArrowDown}')
      expect(Number(handle.getAttribute('aria-valuenow'))).toBe(normal)
    },
  )

  it.each([false, true])(
    'isolates covered map controls while the result list is expanded (filtered: %s)',
    async (filtered) => {
      const user = userEvent.setup()
      render(
        <MemoryRouter>
          <MapPage />
        </MemoryRouter>,
      )
      await screen.findByRole('list', { name: '식당 검색 결과' })
      if (filtered)
        await user.click(screen.getByRole('button', { name: '카페' }))
      await screen.findByRole('list', { name: '식당 검색 결과' })
      const map = screen.getByRole('region', { name: '도쿄 맛집 지도' })
      const saved = screen.getByRole('button', { name: '저장 목록 보기' })
      const handle = screen.getByRole('slider', { name: '식당 목록 높이 조절' })
      handle.focus()
      await user.keyboard('{End}')
      expect(map.closest('[inert]')).not.toBeNull()
      expect(
        screen.queryByRole('button', { name: '저장 목록 보기' }),
      ).not.toBeInTheDocument()
      if (filtered) expect(screen.getByRole('searchbox')).toBeVisible()
      else expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
      await user.keyboard('{ArrowDown}')
      expect(map.closest('[inert]')).toBeNull()
      expect(screen.getByRole('button', { name: '저장 목록 보기' })).toBe(saved)
      expect(screen.getByRole('searchbox')).toBeVisible()
    },
  )

  it.each([
    ['list', 'normal'],
    ['list', 'maximum'],
    ['detail', 'normal'],
    ['detail', 'maximum'],
  ] as const)(
    'preserves the %s panel %s stage when small-screen heights coincide',
    async (panel, stage) => {
      let available = 316
      const rect = document.body.getBoundingClientRect()
      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect',
      ).mockImplementation(() => ({
        ...rect,
        height: available,
        bottom: available,
      }))
      vi.spyOn(window, 'innerHeight', 'get').mockImplementation(() => available)
      const user = userEvent.setup()
      render(mapView())
      await screen.findByRole('list', { name: '식당 검색 결과' })
      if (panel === 'detail')
        await user.click(
          screen.getByRole('link', {
            name: '코코네 돈카츠 신도심점 상세 보기',
          }),
        )
      const label =
        panel === 'detail' ? '식당 상세 높이 조절' : '식당 목록 높이 조절'
      const handle = screen.getByRole('slider', { name: label })
      handle.focus()
      await user.keyboard('{Home}{ArrowUp}')
      if (stage === 'normal')
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      else await user.keyboard('{ArrowUp}')
      available = 768
      fireEvent.resize(window)
      await waitFor(() => {
        const slider = screen.getByLabelText(label)
        const current = Number(slider.getAttribute('aria-valuenow'))
        const minimum = Number(slider.getAttribute('aria-valuemin'))
        const maximum = Number(slider.getAttribute('aria-valuemax'))
        expect(current).toBeGreaterThan(minimum)
        if (stage === 'normal') expect(current).toBeLessThan(maximum)
        else expect(current).toBe(maximum)
      })
      if (panel === 'detail' && stage === 'maximum')
        expect(
          screen.getByRole('dialog', {
            name: '코코네 돈카츠 신도심점 전체 상세',
          }),
        ).toBeVisible()
    },
  )

  it('reveals restaurant results when auth expiry closes the collection sheet', async () => {
    startAuthenticatedSession('map-test-token', 1)
    const user = userEvent.setup()
    render(mapView({ initialEntries: ['/map'] }))
    await screen.findByRole('list', { name: '식당 검색 결과' })
    await user.click(screen.getByRole('button', { name: '저장 목록 보기' }))
    expect(
      screen.getByRole('slider', { name: '컬렉션 목록 높이 조절' }),
    ).toBeVisible()
    act(() => clearAuthSession('expired'))
    expect(
      screen.queryByRole('slider', { name: '컬렉션 목록 높이 조절' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('list', { name: '식당 검색 결과' })).toBeVisible()
    expect(
      screen.getByRole('button', { name: '저장 목록 보기' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('switches from saved collections to a selected map restaurant without stacking sheets', async () => {
    startAuthenticatedSession('map-test-token', 1)
    writeMapSession({
      conditions: {
        keyword: '',
        category: 'all',
        areaCode: null,
        sort: 'recommended',
      },
      searchBounds: null,
      camera: null,
      selectedId: null,
      stage: 'normal',
      detailStage: 'normal',
      isExploring: true,
    })
    const user = userEvent.setup()
    render(mapView({ initialEntries: ['/map'] }))
    await screen.findByRole('list', { name: '식당 검색 결과' })
    await user.click(screen.getByRole('button', { name: '저장 목록 보기' }))
    expect(
      screen.getByRole('slider', { name: '컬렉션 목록 높이 조절' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('slider', { name: '식당 목록 높이 조절' }),
    ).not.toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: '코코네 돈카츠 신도심점 지도 마커' }),
    )
    expect(
      await screen.findByRole('slider', { name: '식당 상세 높이 조절' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('slider', { name: '컬렉션 목록 높이 조절' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '선택한 식당 닫기' }))
    expect(screen.getByRole('list', { name: '식당 검색 결과' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: '저장 목록 보기' }))
    expect(
      screen.getByRole('slider', { name: '컬렉션 목록 높이 조절' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('slider', { name: '식당 상세 높이 조절' }),
    ).not.toBeInTheDocument()
  })

  it('opens menu detail with map context and restores the expanded menu tab on browser back', async () => {
    vi.mocked(getRestaurantMenus).mockResolvedValue({
      menus: [{ menuId: 11, name: '지도 메뉴', price: 1000, currency: 'JPY' }],
      hasNext: false,
    })
    const user = userEvent.setup()
    const MenuDestination = () => {
      const route = useLocation()
      const navigate = useNavigate()
      return (
        <>
          <output>
            {route.pathname} {JSON.stringify(route.state)}
          </output>
          <button onClick={() => navigate(-1)}>지도 돌아가기</button>
          <button
            onClick={() =>
              navigate('/map', {
                replace: true,
                state: { mapRestaurantId: '1', activeTab: 'review' },
              })
            }
          >
            지도 리뷰로 돌아가기
          </button>
        </>
      )
    }
    render(
      <MemoryRouter initialEntries={['/map']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
          <Route
            path="/restaurants/:restaurantId/menus/:menuId"
            element={<MenuDestination />}
          />
        </Routes>
      </MemoryRouter>,
    )
    await user.click(
      await screen.findByRole('link', {
        name: '코코네 돈카츠 신도심점 상세 보기',
      }),
    )
    await user.click(
      screen.getByRole('slider', { name: '식당 상세 높이 조절' }),
    )
    await user.keyboard('{End}')
    await user.click(await screen.findByRole('tab', { name: '메뉴' }))
    await user.click(await screen.findByRole('button', { name: /지도 메뉴/ }))
    expect(screen.getByRole('status')).toHaveTextContent(
      '/restaurants/1/menus/11 {"source":"map"}',
    )
    await user.click(
      screen.getByRole('button', { name: '지도 리뷰로 돌아가기' }),
    )
    expect(await screen.findByRole('tab', { name: /리뷰/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await user.click(screen.getByRole('tab', { name: '메뉴' }))
    await user.click(await screen.findByRole('button', { name: /지도 메뉴/ }))
    await user.click(screen.getByRole('button', { name: '지도 돌아가기' }))
    expect(await screen.findByRole('tab', { name: '메뉴' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      await screen.findByRole('button', { name: /지도 메뉴/ }),
    ).toBeVisible()
  })
  it('shows a retryable regions configuration failure without sample restaurants', async () => {
    vi.mocked(getMapRegions).mockRejectedValueOnce(
      new ApiError(
        {
          success: false,
          code: 'RESTAURANT-017',
          message: '지도 설정이 준비되지 않았습니다.',
          data: null,
          timestamp: '2026-10-19T00:00:00Z',
          path: '/api/v1/restaurants/map/regions',
        },
        503,
      ),
    )
    const user = userEvent.setup()
    render(mapView())
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(
      screen.queryByRole('link', {
        name: '코코네 돈카츠 신도심점 상세 보기',
      }),
    ).not.toBeInTheDocument()
    expect(getMapRestaurants).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: '다시 시도하기' }))
    expect(
      await screen.findByRole('list', { name: '식당 검색 결과' }),
    ).toBeVisible()
  })
  it.each([false, true])(
    'restores the preselection fractional-zoom display mode (pins: %s) after leaving and returning',
    async (isExploring) => {
      const user = userEvent.setup()
      writeMapSession({
        conditions: {
          keyword: '',
          category: 'all',
          areaCode: null,
          sort: 'recommended',
        },
        camera: {
          center: { lat: 35.7, lng: 139.7 },
          zoom: 11.5,
          minZoom: 11,
          bounds: { north: 36, south: 35, east: 140, west: 139 },
        },
        searchBounds: null,
        selectedId: null,
        stage: 'normal',
        detailStage: 'normal',
        isExploring,
      })
      const view = render(mapView())
      await user.click(
        await screen.findByRole('link', {
          name: '코코네 돈카츠 신도심점 상세 보기',
        }),
      )
      view.unmount()
      render(mapView())
      const closeDetail = await screen.findByRole('button', {
        name: '선택한 식당 닫기',
      })
      if (isExploring) {
        expect(
          screen.queryByRole('button', { name: '전체 지역 보기' }),
        ).not.toBeInTheDocument()
      }
      await user.click(closeDetail)
      if (isExploring) {
        expect(
          screen.getByRole('button', { name: '전체 지역 보기' }),
        ).toBeVisible()
        expect(
          screen.queryByRole('button', { name: '우에노 식당 보기' }),
        ).not.toBeInTheDocument()
      } else {
        expect(
          screen.getByRole('button', { name: '우에노 식당 보기' }),
        ).toBeVisible()
      }
    },
  )

  it('returns to the initial bounds when detail was opened before the SDK loaded', async () => {
    const user = userEvent.setup()
    sdkState.status = 'LOADING'
    const view = render(mapView())
    await user.click(
      await screen.findByRole('link', {
        name: '코코네 돈카츠 신도심점 상세 보기',
      }),
    )
    let idle = () => {}
    let zoom = 11
    const fitBounds = vi.fn()
    const map = {
      getDiv: () => ({ clientWidth: 430, clientHeight: 652 }),
      fitBounds,
      addListener: (_name: string, callback: () => void) => {
        idle = callback
        return { remove: vi.fn() }
      },
      getZoom: () => zoom,
      setZoom: (value: number) => {
        zoom = value
      },
      setOptions: vi.fn(),
      panTo: vi.fn(),
      moveCamera: vi.fn(),
      getBounds: () => ({
        toJSON: () => ({ north: 36, south: 35, east: 140, west: 139 }),
      }),
      getCenter: () => ({ toJSON: () => ({ lat: 35.7, lng: 139.7 }) }),
    } as unknown as SdkMap
    sdkState.map = map
    sdkState.status = 'LOADED'
    view.rerender(mapView())
    act(() => idle())
    expect(zoom).toBe(15)
    act(() => sdkState.onIdle?.({ map }))
    const initialFit = fitBounds.mock.calls[0]
    fitBounds.mockClear()
    await user.click(screen.getByRole('button', { name: '선택한 식당 닫기' }))
    expect(fitBounds).toHaveBeenCalledExactlyOnceWith(...initialFit)
    expect(
      screen.getByRole('button', { name: '우에노 식당 보기' }),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: '정렬: 추천순' })).toBeVisible()
  })

  it('reopens results when a successful refresh finishes after the panel collapsed', async () => {
    const user = userEvent.setup()
    const source = vi.mocked(getMapRestaurants)
    render(mapView())
    await screen.findByRole('list', { name: '식당 검색 결과' })
    const existing = createMapPageFixture()
    let resolve!: (value: MapRestaurantPage) => void
    source.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r
        }),
    )
    await user.click(screen.getByRole('button', { name: '카페' }))
    const handle = screen.getByRole('slider', { name: '식당 목록 높이 조절' })
    handle.focus()
    await user.keyboard('{Home}')
    expect(
      screen.queryByRole('list', { name: '식당 검색 결과' }),
    ).not.toBeInTheDocument()
    await act(async () => resolve(existing))
    expect(
      await screen.findByRole('list', { name: '식당 검색 결과' }),
    ).toBeVisible()
    await waitFor(() => {
      const current = Number(handle.getAttribute('aria-valuenow'))
      expect(current).toBeGreaterThan(
        Number(handle.getAttribute('aria-valuemin')),
      )
      expect(current).toBeLessThan(Number(handle.getAttribute('aria-valuemax')))
    })
  })
  it('shows a toast for a zero-count cluster without changing the map or querying that region', async () => {
    const user = userEvent.setup()
    const source = vi.mocked(getMapRestaurants)
    vi.mocked(getMapRegions).mockResolvedValue({
      ...mapRegionsFixture,
      regions: mapRegionsFixture.regions.map((region) =>
        region.name === '우에노' ? { ...region, restaurantCount: 0 } : region,
      ),
    })
    render(mapView({ showToasts: true }))
    await screen.findByRole('list', { name: '식당 검색 결과' })
    const emptyArea = screen.getByRole('button', { name: '우에노 식당 보기' })
    const handle = screen.getByRole('slider', { name: '식당 목록 높이 조절' })
    const panelHeight = handle.getAttribute('aria-valuenow')
    source.mockClear()

    await user.click(emptyArea)

    expect(
      await screen.findByText('이 지역에는 아직 등록된 맛집이 없어요.'),
    ).toBeVisible()
    expect(emptyArea).toBeVisible()
    expect(handle).toHaveAttribute('aria-valuenow', panelHeight)
    expect(source).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('button', { name: '전체 지역 보기' }),
    ).not.toBeInTheDocument()
  })

  it('keeps an empty region panel collapsed even when expanded by keyboard', async () => {
    const user = userEvent.setup()
    const source = vi.mocked(getMapRestaurants)
    const view = render(mapView({ showToasts: true }))
    await screen.findByRole('list', { name: '식당 검색 결과' })
    source.mockResolvedValueOnce({ ...createMapPageFixture(), restaurants: [] })
    await user.click(screen.getByRole('button', { name: '우에노 식당 보기' }))
    await screen.findByText('이 지역에는 아직 등록된 맛집이 없어요.')
    const handle = screen.getByRole('slider', { name: '식당 목록 높이 조절' })
    handle.focus()
    await user.keyboard('{End}')
    expect(handle).toHaveAttribute(
      'aria-valuenow',
      handle.getAttribute('aria-valuemin')!,
    )
    expect(
      screen.queryByRole('button', { name: '지도로 보기' }),
    ).not.toBeInTheDocument()
    view.unmount()
    render(mapView())
    const restoredHandle = await screen.findByRole('slider', {
      name: '식당 목록 높이 조절',
    })
    restoredHandle.focus()
    await user.keyboard('{End}')
    expect(restoredHandle).toHaveAttribute(
      'aria-valuenow',
      restoredHandle.getAttribute('aria-valuemin')!,
    )
  })
  it.each(['empty', 'rows', 'expired'])('retries a 503: %s', async (kind) => {
    const source = vi.mocked(getMapRestaurants)
    const expires = Date.now() + 60_000
    if (kind !== 'rows') {
      const initial = createMapPageFixture()
      source.mockResolvedValueOnce({
        ...initial,
        restaurants:
          kind === 'empty'
            ? []
            : initial.restaurants.map((restaurant) => ({
                ...restaurant,
                validUntil: new Date(expires).toISOString(),
              })),
      })
    }
    const user = userEvent.setup()
    render(mapView())
    await screen.findByRole('slider', {
      name: '식당 목록 높이 조절',
    })
    if (kind !== 'empty')
      await screen.findByRole('list', { name: '식당 검색 결과' })
    else
      await screen.findByRole('heading', { name: '조건에 맞는 맛집이 없어요' })
    source.mockRejectedValueOnce(
      new ApiError(
        {
          success: false,
          code: 'RESTAURANT-017',
          message: 'unavailable',
          data: null,
          timestamp: '2026-10-22T00:00:00Z',
          path: '/api/v1/restaurants/map',
        },
        503,
      ),
    )
    await user.click(screen.getByRole('button', { name: '카페' }))
    let retry = await screen.findByRole('button', { name: '다시 시도하기' })
    expect(retry).toBeVisible()
    if (kind !== 'empty') {
      expect(screen.getByRole('list', { name: '식당 검색 결과' })).toBeVisible()
      expect(
        screen.getByText(
          '식당 목록을 불러오지 못했어요. 이전 결과를 표시하고 있어요.',
        ),
      ).toBeVisible()
    }
    if (kind === 'expired') {
      vi.spyOn(Date, 'now').mockReturnValue(expires)
      act(() => window.dispatchEvent(new Event('pageshow')))
      expect(
        screen.queryByRole('list', { name: '식당 검색 결과' }),
      ).not.toBeInTheDocument()
      expect(screen.getByRole('alert')).toHaveTextContent(
        '식당 목록을 불러오지 못했어요.',
      )
      retry = screen.getByRole('button', { name: '다시 시도하기' })
    }
    await user.click(retry)
    await waitFor(() => expect(retry).not.toBeInTheDocument())
    expect(source.mock.lastCall?.[0]).toMatchObject({ placeType: 'cafe' })
    expect(
      await screen.findByRole('list', { name: '식당 검색 결과' }),
    ).toBeVisible()
  })

  it.each(['initial', 'refresh'])(
    'opens a failed %s request after the panel was collapsed and retries successfully',
    async (reason) => {
      const user = userEvent.setup()
      let rejectRequest!: (reason: Error) => void
      const source = vi.mocked(getMapRestaurants)
      const pending = () =>
        new Promise<MapRestaurantPage>((_, reject) => {
          rejectRequest = reject
        })
      if (reason === 'initial') source.mockImplementationOnce(pending)
      render(mapView())
      if (reason === 'refresh') {
        await screen.findByRole('list', { name: '식당 검색 결과' })
        source.mockImplementationOnce(pending)
        await user.click(screen.getByRole('button', { name: '카페' }))
      }
      const handle = await screen.findByRole('slider', {
        name: '식당 목록 높이 조절',
      })
      handle.focus()
      await user.keyboard('{Home}')
      await act(async () => rejectRequest(new Error('network')))
      const retry = await screen.findByRole('button', { name: '다시 시도하기' })
      expect(retry).toBeVisible()
      await user.click(retry)
      expect(
        await screen.findByRole('list', { name: '식당 검색 결과' }),
      ).toBeVisible()
    },
  )
  it('keeps search available but hides restaurant panels and map actions when the map fails', async () => {
    sdkState.status = 'FAILED'
    render(mapView())
    expect(await screen.findByText('지도를 불러오지 못했어요.')).toBeVisible()
    expect(screen.getByRole('searchbox')).toBeVisible()
    expect(
      screen.queryByRole('region', { name: '지도 식당 목록' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '저장 목록 보기' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '다시 시도하기' })).toBeVisible()
  })
  it.each(['search', 'category'])(
    'opens an empty %s sheet and allows collapse and expansion without pins',
    async (entry) => {
      const user = userEvent.setup()
      render(
        <MemoryRouter
          initialEntries={[
            entry === 'search'
              ? {
                  pathname: '/map',
                  state: { source: 'map', keyword: '없는 식당' },
                }
              : '/map',
          ]}
        >
          <MapPage />
          <ToastRegion />
        </MemoryRouter>,
      )
      if (entry === 'category') {
        await screen.findByRole('list', { name: '식당 검색 결과' })
        vi.mocked(getMapRestaurants).mockImplementationOnce(
          async (request) => ({
            ...createMapPageFixture(request),
            restaurants: [],
          }),
        )
        await user.click(screen.getByRole('button', { name: '주점' }))
      }
      expect(
        await within(await screen.findByRole('alert')).findByText(
          '조건에 맞는 맛집이 없어요.',
        ),
      ).toBeInTheDocument()
      expect(
        await screen.findByRole('heading', {
          name: '조건에 맞는 맛집이 없어요',
        }),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('list', { name: '식당 검색 결과' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /지도 마커$/ }),
      ).not.toBeInTheDocument()
      const handle = screen.getByRole('slider', { name: '식당 목록 높이 조절' })
      const minimum = Number(handle.getAttribute('aria-valuemin'))
      const normal = Number(handle.getAttribute('aria-valuenow'))
      expect(normal).toBeGreaterThan(minimum)
      handle.focus()
      await user.keyboard('{End}')
      expect(Number(handle.getAttribute('aria-valuenow'))).toBeGreaterThan(
        normal,
      )
      await user.keyboard('{Home}')
      expect(Number(handle.getAttribute('aria-valuenow'))).toBe(minimum)
      await user.keyboard('{ArrowUp}')
      expect(Number(handle.getAttribute('aria-valuenow'))).toBeGreaterThan(
        minimum,
      )
      expect(
        screen.getByRole('button', { name: '어디든 예약 요청' }),
      ).toBeVisible()
      expect(screen.getByRole('searchbox')).toHaveValue(
        entry === 'search' ? '없는 식당' : '',
      )
      if (entry === 'category')
        expect(screen.getByRole('button', { name: '주점' })).toHaveAttribute(
          'aria-pressed',
          'true',
        )
    },
  )
  it('reuses the last query bounds when switching from an empty bar list to restaurants', async () => {
    const user = userEvent.setup()
    render(mapView({ showToasts: true }))
    await screen.findByRole('list', { name: '식당 검색 결과' })
    const source = vi.mocked(getMapRestaurants)
    source.mockImplementationOnce(async (request) => ({
      ...createMapPageFixture(request),
      restaurants: [],
    }))
    await user.click(screen.getByRole('button', { name: '주점' }))
    await screen.findByText('조건에 맞는 맛집이 없어요.')
    const handle = screen.getByRole('slider', { name: '식당 목록 높이 조절' })
    handle.focus()
    await user.keyboard('{End}')
    expect(Number(handle.getAttribute('aria-valuenow'))).toBeGreaterThan(
      Number(handle.getAttribute('aria-valuemin')),
    )
    const resizedMap = {
      getBounds: () => ({
        toJSON: () => ({
          ...mapRegionsFixture.initialBounds,
          north: mapRegionsFixture.queryLimits.supportedBounds.north + 0.01,
        }),
      }),
      getCenter: () => ({ toJSON: () => ({ lat: 35.7, lng: 139.7 }) }),
      getDiv: () => ({ clientWidth: 393, clientHeight: 677 }),
      getZoom: () => 11,
    } as unknown as SdkMap
    act(() => sdkState.onIdle?.({ map: resizedMap }))
    await user.click(screen.getByRole('button', { name: '음식점' }))
    await screen.findByRole('list', { name: '식당 검색 결과' })
    expect(source.mock.lastCall?.[0]).toEqual({
      ...mapRegionsFixture.initialBounds,
      sort: 'recommend',
      placeType: 'restaurant',
    })
  })
  it('applies a returned search without losing the category, then clears only the keyword', async () => {
    const user = userEvent.setup()
    writeMapSession({
      conditions: {
        keyword: '',
        category: 'cafe',
        sort: 'recommended',
        areaCode: null,
      },
      camera: null,
      searchBounds: null,
      selectedId: null,
      stage: 'normal',
      detailStage: 'normal',
      isExploring: true,
    })
    render(
      mapView({
        initialEntries: [
          { pathname: '/map', state: { source: 'map', keyword: '없는 식당' } },
        ],
      }),
    )
    await screen.findByRole('heading', { name: '조건에 맞는 맛집이 없어요' })
    expect(screen.getByRole('button', { name: '카페' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(screen.getByRole('button', { name: '지도 검색어 지우기' }))
    await screen.findByRole('list', { name: '식당 검색 결과' })
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(screen.getByRole('button', { name: '카페' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
  it('restores category and panel after leaving and returning', async () => {
    const user = userEvent.setup()
    const view = render(mapView())
    await screen.findByRole('list', { name: '식당 검색 결과' })
    await user.click(screen.getByRole('button', { name: '카페' }))
    const slider = screen.getByRole('slider', { name: '식당 목록 높이 조절' })
    slider.focus()
    await user.keyboard('{End}')
    view.unmount()
    render(mapView())
    expect(screen.getByRole('button', { name: '카페' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const restoredHandle = await screen.findByRole('slider', {
      name: '식당 목록 높이 조절',
    })
    expect(restoredHandle).toHaveAttribute(
      'aria-valuenow',
      restoredHandle.getAttribute('aria-valuemax')!,
    )
    expect(
      screen.queryByRole('button', { name: '지도로 보기' }),
    ).not.toBeInTheDocument()
  })
  it('restores scroll when reopening the list and resets it when the filter changes', async () => {
    const user = userEvent.setup()
    render(mapView())
    await screen.findByRole('list', { name: '식당 검색 결과' })
    await user.click(screen.getByRole('button', { name: '카페' }))
    const slider = screen.getByRole('slider', { name: '식당 목록 높이 조절' })
    slider.focus()
    await user.keyboard('{End}')
    const scroller = screen
      .getByRole('list', { name: '식당 검색 결과' })
      .closest('[data-map-list]')!.parentElement!
    fireEvent.scroll(scroller, { target: { scrollTop: 80 } })
    slider.focus()
    await user.keyboard('{Home}')
    expect(slider).toHaveAttribute(
      'aria-valuenow',
      slider.getAttribute('aria-valuemin')!,
    )
    expect(slider).toHaveFocus()
    expect(screen.getByRole('button', { name: '카페' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.queryByRole('button', { name: '지도로 보기' }),
    ).not.toBeInTheDocument()
    await user.keyboard('{ArrowUp}')
    expect(scroller.scrollTop).toBe(80)
    expect(
      screen.getByRole('link', { name: '도쿄 카페 미리보기 상세 보기' }),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: '음식점' }))
    await screen.findByRole('link', {
      name: '코코네 돈카츠 신도심점 상세 보기',
    })
    expect(
      screen
        .getByRole('list', { name: '식당 검색 결과' })
        .closest('[data-map-list]')!.parentElement!.scrollTop,
    ).toBe(0)
  })

  it('sorts the server list and closes the sort menu on selection', async () => {
    const user = userEvent.setup()
    render(mapView())
    await screen.findByRole('list', { name: '식당 검색 결과' })
    await user.click(screen.getByRole('button', { name: '정렬: 추천순' }))
    await user.click(screen.getByRole('menuitemradio', { name: '별점순' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '정렬: 별점순' })).toHaveFocus()
    const list = screen.getByRole('list', { name: '식당 검색 결과' })
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent(
      '히마와리 스시 신도심점',
    )
  })
  it('opens a selected restaurant, expands details, switches tabs and returns to its filtered list', async () => {
    const user = userEvent.setup()
    render(mapView())
    await screen.findByRole('list', { name: '식당 검색 결과' })
    await user.click(screen.getByRole('button', { name: '시부야 식당 보기' }))
    const list = await screen.findByRole('list', { name: '식당 검색 결과' })
    const scroller = list.closest('[data-map-list]')!.parentElement!
    fireEvent.scroll(scroller, { target: { scrollTop: 180 } })
    await user.click(
      screen.getByRole('link', { name: '야키니쿠 리키마루 상세 보기' }),
    )
    const slider = screen.getByRole('slider', { name: '식당 상세 높이 조절' })
    slider.focus()
    await user.keyboard('{End}')
    expect(
      screen.getByRole('heading', { name: '야키니쿠 리키마루' }),
    ).toBeVisible()
    await user.click(screen.getByRole('tab', { name: '메뉴' }))
    expect(await screen.findByText('메뉴 리스트를 준비중이에요.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: '식당 상세 닫기' }))
    expect(
      screen
        .getByRole('list', { name: '식당 검색 결과' })
        .closest('[data-map-list]')!.parentElement!.scrollTop,
    ).toBe(180)
    await waitFor(() =>
      expect(
        screen.getByRole('link', { name: '야키니쿠 리키마루 상세 보기' }),
      ).toHaveFocus(),
    )
    expect(
      screen.getByRole('link', { name: '야키니쿠 리키마루 상세 보기' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('link', {
        name: '코코네 돈카츠 신도심점 상세 보기',
      }),
    ).not.toBeInTheDocument()
  })

  it('clears the selected restaurant when the category changes', async () => {
    const user = userEvent.setup()
    render(mapView())
    await screen.findByRole('list', { name: '식당 검색 결과' })
    await user.click(
      screen.getByRole('link', { name: '코코네 돈카츠 신도심점 상세 보기' }),
    )
    await user.click(screen.getByRole('button', { name: '카페' }))
    expect(
      screen.queryByRole('slider', { name: '식당 상세 높이 조절' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: '도쿄 카페 미리보기 상세 보기' }),
    ).toBeVisible()
  })

  it.each([false, true])(
    'restores map conditions and detail after the real reservation form exits (edited: %s)',
    async (edited) => {
      startAuthenticatedSession('map-test-token', 1)
      vi.mocked(getRestaurantMain).mockResolvedValue({
        ...createMapSummaryFixture(1),
        thumbnailUrl: 'https://images.test/restaurant.webp',
      })
      const user = userEvent.setup()
      render(
        <MemoryRouter initialEntries={['/map']}>
          <Suspense fallback={<p>예약 화면 로딩 중</p>}>
            <Routes>
              <Route path="/map" element={<MapPage />} />
              <Route
                path="/restaurants/:restaurantId/reservations/new"
                element={<RestaurantReservationNewPage />}
              />
            </Routes>
          </Suspense>
        </MemoryRouter>,
      )
      await screen.findByRole('list', { name: '식당 검색 결과' })
      await user.click(screen.getByRole('button', { name: '음식점' }))
      await user.click(
        await screen.findByRole('link', {
          name: '코코네 돈카츠 신도심점 상세 보기',
        }),
      )
      screen.getByRole('slider', { name: '식당 상세 높이 조절' }).focus()
      await user.keyboard('{End}')
      const panel = await screen.findByRole('tabpanel', { name: '매장 정보' })
      await waitFor(() =>
        expect(
          within(panel).queryByText('매장 정보를 불러오고 있어요.'),
        ).not.toBeInTheDocument(),
      )
      const savedScroll = 180
      const scrollRoot = panel.closest('.overflow-y-auto') as HTMLElement
      fireEvent.scroll(scrollRoot, { target: { scrollTop: savedScroll } })
      await user.click(await screen.findByRole('button', { name: '예약하기' }))
      const guestName = await screen.findByRole('textbox', { name: '예약자명' })
      if (edited) await user.type(guestName, '테스트')
      await user.click(screen.getByRole('button', { name: '뒤로가기' }))
      if (edited) {
        expect(await screen.findByRole('alertdialog')).toBeVisible()
        await user.click(screen.getByRole('button', { name: '계속 예약하기' }))
        expect(guestName).toHaveValue('테스트')
        await user.click(screen.getByRole('button', { name: '뒤로가기' }))
        await user.click(screen.getByRole('button', { name: '그만두기' }))
      }
      expect(
        await screen.findByRole('dialog', {
          name: '코코네 돈카츠 신도심점 전체 상세',
        }),
      ).toBeVisible()
      expect(screen.getByRole('tab', { name: '매장 정보' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      await waitFor(() =>
        expect(
          screen
            .getByRole('tabpanel', { name: '매장 정보' })
            .closest('.overflow-y-auto'),
        ).toHaveProperty('scrollTop', savedScroll),
      )
      await user.click(screen.getByRole('button', { name: '식당 상세 닫기' }))
      expect(screen.getByRole('button', { name: '음식점' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      expect(
        screen.getByRole('link', {
          name: '코코네 돈카츠 신도심점 상세 보기',
        }),
      ).toBeVisible()
    },
  )

  it('checks review eligibility from the map and opens the matching reservation review', async () => {
    startAuthenticatedSession('map-test-token', 1)
    vi.mocked(getRestaurantReviews).mockResolvedValue({
      averageRating: 5,
      reviewCount: 1,
      reviews: [
        {
          reviewId: 1,
          rating: 5,
          content: '지도 리뷰',
          keywords: [],
          previewImageUrls: [],
        },
      ],
      hasNext: false,
    })
    vi.mocked(getVisitedReservations).mockResolvedValue({
      content: [{ restaurantId: 1, reservationId: 77, reviewable: true }],
      hasNext: false,
    })
    const user = userEvent.setup()
    const ReviewDestination = () => {
      const location = useLocation()
      const navigate = useNavigate()
      return (
        <>
          <output>
            {location.pathname}
            {location.search}
          </output>
          <button onClick={() => navigate(-1)}>리뷰 취소 후 지도 복귀</button>
        </>
      )
    }
    render(
      <MemoryRouter initialEntries={['/map']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
          <Route
            path="/restaurants/:restaurantId/reviews/new"
            element={<ReviewDestination />}
          />
        </Routes>
      </MemoryRouter>,
    )
    await user.click(
      await screen.findByRole('link', {
        name: '코코네 돈카츠 신도심점 상세 보기',
      }),
    )
    screen.getByRole('slider', { name: '식당 상세 높이 조절' }).focus()
    await user.keyboard('{End}')
    await user.click(screen.getByRole('tab', { name: /리뷰/ }))
    await user.click(
      await screen.findByRole('button', { name: '높은 평점 순' }),
    )
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '높은 평점 순' }),
      ).toHaveAttribute('aria-pressed', 'true'),
    )
    const scrollRoot = screen
      .getByRole('tabpanel', { name: '리뷰' })
      .closest('.overflow-y-auto') as HTMLElement
    scrollRoot.scrollTop = 240
    fireEvent.scroll(scrollRoot)
    await user.click(
      await screen.findByRole('button', { name: '리뷰 작성하기' }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      '/restaurants/1/reviews/new?reservationId=77',
    )
    expect(getVisitedReservations).toHaveBeenCalledWith({
      restaurantId: 1,
      reviewStatus: 'unreviewed',
      size: 1,
    })
    await user.click(
      screen.getByRole('button', { name: '리뷰 취소 후 지도 복귀' }),
    )
    expect(await screen.findByRole('tab', { name: /리뷰/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.getByRole('button', { name: '높은 평점 순' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() =>
      expect(
        screen
          .getByRole('tabpanel', { name: '리뷰' })
          .closest('.overflow-y-auto'),
      ).toHaveProperty('scrollTop', 240),
    )
  })

  it('restores the selected restaurant review tab after guest moderation login', async () => {
    vi.mocked(getRestaurantReviews).mockResolvedValue({
      averageRating: 5,
      reviewCount: 1,
      reviews: [
        {
          reviewId: 1,
          reviewerNickname: '테스트 작성자',
          rating: 5,
          content: '지도 리뷰',
          keywords: [],
          previewImageUrls: [],
        },
      ],
      hasNext: false,
    })
    const user = userEvent.setup()
    const guest = render(mapView({ initialEntries: ['/map'] }))
    await user.click(
      await screen.findByRole('link', {
        name: '코코네 돈카츠 신도심점 상세 보기',
      }),
    )
    screen.getByRole('slider', { name: '식당 상세 높이 조절' }).focus()
    await user.keyboard('{End}')
    await user.click(screen.getByRole('tab', { name: /리뷰/ }))
    await user.click(
      await screen.findByRole('button', { name: '테스트 작성자 리뷰 더보기' }),
    )
    await user.click(screen.getByRole('button', { name: '신고하기' }))
    await user.click(
      await screen.findByRole('button', { name: '카카오로 로그인하기' }),
    )
    const redirect = '/map?reviewRestaurantId=1'
    expect(mockStartKakaoOAuth).toHaveBeenLastCalledWith(redirect)
    guest.unmount()
    const key = 'hashi:map:oauth-resume:v1'
    const checkpoint = sessionStorage.getItem(key)
    expect(checkpoint).not.toBeNull()
    clearMapSession()
    sessionStorage.setItem(key, checkpoint!)
    startAuthenticatedSession('map-test-token', 1)
    render(mapView({ initialEntries: [redirect] }))
    const detail = await screen.findByRole('dialog', {
      name: '코코네 돈카츠 신도심점 전체 상세',
    })
    expect(
      await within(detail).findByRole('tab', { name: /리뷰/ }),
    ).toHaveAttribute('aria-selected', 'true')
    expect(sessionStorage.getItem(key)).toBeNull()
  })

  it.each(['form back', 'history back', 'report success'] as const)(
    'restores the map review sort and scroll after %s from the report screen',
    async (exit) => {
      startAuthenticatedSession('map-test-token', 1)
      vi.mocked(getRestaurantReviews).mockResolvedValue({
        averageRating: 5,
        reviewCount: 1,
        reviews: [
          {
            reviewId: 1,
            reviewerNickname: '테스트 작성자',
            rating: 5,
            content: '지도 리뷰',
            keywords: [],
            previewImageUrls: [],
          },
        ],
        hasNext: false,
      })
      const user = userEvent.setup()
      // Match the app's data router so the test exercises its navigation timing.
      const router = createMemoryRouter(
        [
          { path: '/map', element: <MapPage /> },
          { path: '/reviews/:reviewId/report', element: <ReviewReportPage /> },
        ],
        { initialEntries: ['/map'] },
      )
      render(<RouterProvider router={router} />)

      await user.click(
        await screen.findByRole('link', {
          name: '코코네 돈카츠 신도심점 상세 보기',
        }),
      )
      screen.getByRole('slider', { name: '식당 상세 높이 조절' }).focus()
      await user.keyboard('{End}')
      await user.click(screen.getByRole('tab', { name: /리뷰/ }))
      await user.click(
        await screen.findByRole('button', { name: '높은 평점 순' }),
      )
      const getReviewScrollRoot = () =>
        screen
          .getByRole('tabpanel', { name: '리뷰' })
          .closest<HTMLElement>('.overflow-y-auto')!
      const scrollRoot = getReviewScrollRoot()
      scrollRoot.scrollTop = 240
      fireEvent.scroll(scrollRoot)

      await user.click(
        await screen.findByRole('button', {
          name: '테스트 작성자 리뷰 더보기',
        }),
      )
      await user.click(screen.getByRole('button', { name: '신고하기' }))
      const report = await screen.findByRole('region', { name: '리뷰 신고' })
      if (exit === 'form back') {
        await user.click(
          within(report).getByRole('button', { name: '뒤로가기' }),
        )
      } else if (exit === 'history back') {
        await act(async () => {
          await router.navigate(-1)
        })
      } else {
        await user.click(
          within(report).getByRole('radio', {
            name: '근거 없이 악의적인 내용',
          }),
        )
        await user.click(
          within(report).getByRole('button', { name: '신고하기' }),
        )
        const confirm = await screen.findByRole('dialog', {
          name: '이 리뷰를 신고할까요?',
        })
        await user.click(
          within(confirm).getByRole('button', { name: '신고하기' }),
        )
      }

      const detail = await screen.findByRole('dialog', {
        name: '코코네 돈카츠 신도심점 전체 상세',
      })
      expect(
        await within(detail).findByRole('tab', { name: /리뷰/ }),
      ).toHaveAttribute('aria-selected', 'true')
      expect
        .soft(within(detail).getByRole('button', { name: '높은 평점 순' }))
        .toHaveAttribute('aria-pressed', 'true')
      await waitFor(() =>
        expect(getReviewScrollRoot()).toHaveProperty('scrollTop', 240),
      )
    },
  )

  it.each(['expired', 'logout', 'account-change'] as const)(
    'handles a late review auth error after %s without affecting another session',
    async (transition) => {
      startAuthenticatedSession('map-test-token', 1)
      let rejectRequest!: (reason: unknown) => void
      vi.mocked(getVisitedReservations).mockImplementationOnce(
        () => new Promise((_, reject) => (rejectRequest = reject)),
      )
      const user = userEvent.setup()
      render(
        <MemoryRouter initialEntries={['/map']}>
          <Routes>
            <Route path="/map" element={<MapPage />} />
            <Route path="/login-required" element={<p>로그인 안내 화면</p>} />
          </Routes>
        </MemoryRouter>,
      )
      await user.click(
        await screen.findByRole('link', {
          name: '코코네 돈카츠 신도심점 상세 보기',
        }),
      )
      screen.getByRole('slider', { name: '식당 상세 높이 조절' }).focus()
      await user.keyboard('{End}')
      await user.click(screen.getByRole('tab', { name: /리뷰/ }))
      await user.click(
        await screen.findByRole('button', { name: '리뷰 작성하기' }),
      )
      await waitFor(() =>
        expect(getVisitedReservations).toHaveBeenCalledTimes(1),
      )
      act(() => {
        if (transition === 'account-change')
          startAuthenticatedSession('other-account-token', 2)
        else clearAuthSession(transition === 'expired' ? 'expired' : undefined)
      })
      await act(async () => {
        rejectRequest(new HttpStatusError(401))
      })
      if (transition === 'expired')
        expect(await screen.findByText('로그인 안내 화면')).toBeVisible()
      else {
        expect(screen.queryByText('로그인 안내 화면')).not.toBeInTheDocument()
        expect(
          screen.getByRole('dialog', {
            name: '코코네 돈카츠 신도심점 전체 상세',
          }),
        ).toBeVisible()
      }
    },
  )

  it('preserves the map return destination when a guest tries to save', async () => {
    const user = userEvent.setup()
    const LoginDestination = () => (
      <output>{JSON.stringify(useLocation().state)}</output>
    )
    render(
      <MemoryRouter initialEntries={['/map']}>
        <Routes>
          <Route path="/map" element={<MapPage />} />
          <Route path="/login-required" element={<LoginDestination />} />
        </Routes>
      </MemoryRouter>,
    )
    await user.click(
      await screen.findByRole('link', {
        name: '코코네 돈카츠 신도심점 상세 보기',
      }),
    )
    await user.click(
      screen.getByRole('button', { name: '코코네 돈카츠 신도심점 저장' }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      '"pathname":"/map"',
    )
  })

  it('closes the map save dialog on app back without leaving the map', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'HASHINavigation/1',
    )
    vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
    startAuthenticatedSession('account', 1)
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/map']}>
        <MapPage />
      </MemoryRouter>,
    )
    await user.click(
      await screen.findByRole('link', {
        name: '코코네 돈카츠 신도심점 상세 보기',
      }),
    )
    await user.click(
      screen.getByRole('button', { name: '코코네 돈카츠 신도심점 저장' }),
    )
    expect(
      await screen.findByRole('button', { name: '새 컬렉션 만들기' }),
    ).toBeVisible()

    act(() => {
      expect(dispatchNativeBack()).toEqual({
        intercepted: true,
        navigating: false,
      })
    })

    expect(
      screen.queryByRole('button', { name: '새 컬렉션 만들기' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '코코네 돈카츠 신도심점 저장' }),
    ).toBeVisible()
  })

  it('discards an abandoned login checkpoint when a guest returns to the map', async () => {
    writeMapSession({
      conditions: {
        keyword: '',
        category: 'restaurant',
        sort: 'recommended',
        areaCode: null,
      },
      searchBounds: null,
      camera: null,
      selectedId: null,
      stage: 'normal',
      detailStage: 'normal',
      isExploring: true,
    })
    persistMapSessionForOAuth()
    expect(sessionStorage.getItem('hashi:map:oauth-resume:v1')).not.toBeNull()
    render(mapView())
    await screen.findByRole('list', { name: '식당 검색 결과' })
    expect(sessionStorage.getItem('hashi:map:oauth-resume:v1')).toBeNull()
  })
})

it.each([false, true])(
  'keeps map state and requests anywhere reservation with authenticated=%s',
  async (authenticated) => {
    if (authenticated) startAuthenticatedSession('map-test-token', 1)
    mockStartKakaoOAuth.mockClear()
    const user = userEvent.setup()
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/map', state: { source: 'map', keyword: '없는 식당' } },
        ]}
      >
        <Routes>
          <Route path="/map" element={<MapPage />} />
          <Route
            path="/reservations/anywhere"
            element={<p>어디든 예약 화면</p>}
          />
        </Routes>
      </MemoryRouter>,
    )
    await user.click(
      await screen.findByRole('button', { name: '어디든 예약 요청' }),
    )
    if (authenticated) {
      expect(await screen.findByText('어디든 예약 화면')).toBeInTheDocument()
    } else {
      expect(screen.getByRole('dialog', { name: '로그인 안내' })).toBeVisible()
      expect(screen.getByRole('searchbox')).toHaveValue('없는 식당')
      await user.click(
        screen.getByRole('button', { name: '카카오로 로그인하기' }),
      )
      expect(mockStartKakaoOAuth).toHaveBeenCalledWith('/reservations/anywhere')
    }
  },
)
