import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getCollection } from '@/features/collection/api/getCollection'
import { getCollections } from '@/features/collection/api/getCollections'
import { getSavedRestaurants } from '@/features/collection/api/getSavedRestaurants'
import { SavedQueryPage } from '@/pages/saved/SavedQueryPage'
import { HttpStatusError } from '@/shared/api/apiError'
import { collectionQueryKeys } from '@/features/collection/queries/collectionQueryKeys'
import { clearAuthSession, setAccessToken } from '@/shared/auth/authSession'

vi.mock('@/features/collection/api/getCollection', () => ({
  getCollection: vi.fn(),
}))
vi.mock('@/features/collection/api/getCollections', () => ({
  getCollections: vi.fn(),
}))
vi.mock('@/features/collection/api/getSavedRestaurants', () => ({
  getSavedRestaurants: vi.fn(),
}))

const observers = new Set<IntersectionObserverCallback>()
const roots: (Element | Document | null | undefined)[] = []
const clients: QueryClient[] = []
const setup = (
  path = '/saved',
  props: ComponentProps<typeof SavedQueryPage> = {},
) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
  clients.push(client)
  const router = createMemoryRouter(
    [
      { path: '/saved', element: <SavedQueryPage {...props} /> },
      {
        path: '/saved/collections/:collectionId',
        element: <SavedQueryPage {...props} />,
      },
      { path: '/restaurants/:restaurantId', element: <div>식당 상세</div> },
    ],
    { initialEntries: [path] },
  )
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, user: userEvent.setup(), client }
}

beforeEach(() => {
  vi.resetAllMocks()
  setAccessToken('test-session')
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        private callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        roots.push(options?.root)
      }
      observe() {
        observers.add(this.callback)
      }
      disconnect() {
        observers.delete(this.callback)
      }
    },
  )
})
afterEach(() => {
  cleanup()
  clients.splice(0).forEach((client) => client.clear())
  observers.clear()
  roots.length = 0
  clearAuthSession()
  vi.unstubAllGlobals()
})

const intersect = async () => {
  await act(async () => {
    for (const callback of [...observers]) {
      callback(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      )
    }
  })
}

describe('컬렉션 서버 조회 화면', () => {
  it('카페 필터 결과가 비어 있을 때만 분류별 안내를 표시한다', async () => {
    vi.mocked(getCollection).mockResolvedValue({
      collectionId: 8,
      name: '여행',
    })
    vi.mocked(getSavedRestaurants).mockResolvedValue({
      content: [],
      hasNext: false,
      totalCount: 0,
    })
    const message = '아직 이 컬렉션에 저장된 카페가 없어요'
    const { user } = setup('/saved/collections/8?category=cafe')
    expect(await screen.findByText(message)).toBeVisible()

    await user.click(screen.getByRole('button', { name: '분류 선택' }))
    await user.click(screen.getByRole('menuitemradio', { name: '전체' }))
    await screen.findByRole('list', { name: '저장 식당' })
    expect(screen.queryByText(message)).not.toBeInTheDocument()
  })

  it('서버 전체 개수를 표시하고 추가 조회 실패에도 기존 목록을 보존해 재시도한다', async () => {
    vi.mocked(getCollections)
      .mockResolvedValueOnce({
        collections: [{ collectionId: 8, name: '여행', savedCount: 23 }],
        totalCount: 42,
        hasNext: true,
        nextCursor: 8,
      })
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({
        collections: [{ collectionId: 7, name: '카페' }],
        totalCount: 42,
        hasNext: false,
      })
    const { user } = setup()
    expect(await screen.findByText('총 42개')).toBeVisible()
    expect(screen.getByText('23')).toBeVisible()
    await waitFor(() => expect(observers.size).toBeGreaterThan(0))
    expect(roots.at(-1)).toBe(
      screen.getByRole('region', { name: '컬렉션 목록' }),
    )
    await intersect()
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(
      screen.getByRole('button', { name: '여행 컬렉션 열기' }),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(
      await screen.findByRole('button', { name: '카페 컬렉션 열기' }),
    ).toBeVisible()
    expect(getCollections).toHaveBeenLastCalledWith(
      { size: 20, cursor: 8 },
      expect.any(AbortSignal),
    )
    expect(screen.getByText('총 42개')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('초기 실패를 빈 목록으로 바꾸지 않고 재시도 후 실제 빈 목록을 표시한다', async () => {
    vi.mocked(getCollections)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ collections: [], totalCount: 0, hasNext: false })
    const { user } = setup()
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.queryByText('총 0개')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByText('총 0개')).toBeVisible()
    expect(
      screen.getByRole('list', { name: '저장 컬렉션' }).children,
    ).toHaveLength(0)
  })

  it('잘못된 컬렉션 ID는 상세를 조회하지 않고 저장 목록으로 이력을 교체한다', async () => {
    vi.mocked(getCollections).mockResolvedValue({
      collections: [],
      totalCount: 0,
      hasNext: false,
    })
    const { router } = setup('/saved/collections/not-an-id')

    expect(
      await screen.findByRole('list', { name: '저장 컬렉션' }),
    ).toBeVisible()
    expect(router.state.location.pathname).toBe('/saved')
    expect(router.state.historyAction).toBe('REPLACE')
    expect(getCollection).not.toHaveBeenCalled()
    expect(getSavedRestaurants).not.toHaveBeenCalled()
  })

  it('상세 직접 진입 중 목록으로 보내지 않고 서버 ID·정렬·분류를 사용한다', async () => {
    let finish!: (value: Awaited<ReturnType<typeof getCollection>>) => void
    vi.mocked(getCollection).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    vi.mocked(getSavedRestaurants).mockResolvedValue({
      content: [{ restaurantId: 55, name: '스시', rating: 4.8 }],
      totalCount: 12,
      hasNext: false,
    })
    const actions = vi.fn(() => <button>편집하기</button>)
    const { router, user } = setup(
      '/saved/collections/8?sort=reviews&category=cafe',
      { renderDetailActions: actions, renderRestaurantActions: actions },
    )
    expect(
      screen.getByRole('status', { name: '저장 식당 목록 로딩 중' }),
    ).toBeVisible()
    expect(router.state.location.pathname).toBe('/saved/collections/8')
    await act(async () =>
      finish({ collectionId: 8, name: '여행', savedCount: 100, owner: false }),
    )
    expect(await screen.findByRole('heading', { name: '여행' })).toBeVisible()
    expect(getSavedRestaurants).toHaveBeenCalledWith(
      8,
      { sort: 'review', placeType: 'cafe', size: 20 },
      expect.any(AbortSignal),
    )
    expect(screen.getByText('총 12곳')).toBeVisible()
    expect(screen.queryByText('총 1곳')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '컬렉션 더보기' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /스시 4.8/ }))
    expect(router.state.location.pathname).toContain('/55')
    expect(getCollections).not.toHaveBeenCalled()
    expect(actions).not.toHaveBeenCalled()
  })

  it('서버 응답에 없는 저장 수·공개 여부·평점은 화면에 만들지 않는다', async () => {
    vi.mocked(getCollections).mockResolvedValue({
      collections: [{ collectionId: 8, name: '여행' }],
      hasNext: false,
    })
    vi.mocked(getCollection).mockResolvedValue({
      collectionId: 8,
      name: '여행',
    })
    vi.mocked(getSavedRestaurants).mockResolvedValue({
      content: [{ restaurantId: 55, name: '스시', area: '도쿄' }],
      hasNext: false,
    })
    const { user, router } = setup()
    const collection = await screen.findByRole('button', {
      name: '여행 컬렉션 열기',
    })
    expect(
      within(collection).queryByText(/^(공개|비공개|0)$/),
    ).not.toBeInTheDocument()
    await user.click(collection)
    const restaurant = await screen.findByRole('button', { name: '스시 도쿄' })
    expect(within(restaurant).queryByText('0.0')).not.toBeInTheDocument()
    await user.click(restaurant)
    expect(router.state.location.pathname).toBe('/restaurants/55')
  })

  it('키보드로 선택한 정렬을 API 요청에 반영하고 필터를 바꿔도 유지한다', async () => {
    vi.mocked(getCollection).mockResolvedValue({
      collectionId: 8,
      name: '여행',
    })
    vi.mocked(getSavedRestaurants).mockResolvedValue({
      content: [],
      hasNext: false,
    })
    const { user } = setup('/saved/collections/8')
    const sort = await screen.findByRole('button', { name: '정렬 선택' })
    await user.click(sort)
    await user.keyboard('{End}{Enter}')
    expect(sort).toHaveFocus()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '분류 선택' }))
    await user.click(screen.getByRole('menuitemradio', { name: '카페' }))
    await waitFor(() =>
      expect(getSavedRestaurants).toHaveBeenLastCalledWith(
        8,
        { sort: 'review', placeType: 'cafe', size: 20 },
        expect.any(AbortSignal),
      ),
    )
    expect(screen.getByText('리뷰순')).toBeVisible()
  })

  it('분류 변경 시 이전 식당을 새 필터 결과로 표시하지 않는다', async () => {
    vi.mocked(getCollection).mockResolvedValue({
      collectionId: 8,
      name: '여행',
      savedCount: 100,
    })
    vi.mocked(getSavedRestaurants)
      .mockResolvedValueOnce({
        content: [{ restaurantId: 55, name: '스시' }],
        totalCount: 100,
        hasNext: false,
      })
      .mockResolvedValueOnce({
        content: [{ restaurantId: 56, name: '라떼' }],
        totalCount: 12,
        hasNext: false,
      })
      .mockResolvedValueOnce({ content: [], totalCount: 0, hasNext: false })
    const { user, router } = setup('/saved/collections/8')
    expect(await screen.findByRole('button', { name: '스시' })).toBeVisible()
    expect(screen.getByText('총 100곳')).toBeVisible()
    await user.click(screen.getByRole('button', { name: '분류 선택' }))
    await user.click(screen.getByRole('menuitemradio', { name: '카페' }))
    expect(await screen.findByRole('button', { name: '라떼' })).toBeVisible()
    expect(screen.getByText('총 12곳')).toBeVisible()
    expect(screen.queryByText('총 100곳')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '스시' }),
    ).not.toBeInTheDocument()
    expect(router.state.location.search).toContain('category=cafe')
    expect(getSavedRestaurants).toHaveBeenLastCalledWith(
      8,
      { sort: 'latest', placeType: 'cafe', size: 20 },
      expect.any(AbortSignal),
    )
    await user.click(screen.getByRole('button', { name: '분류 선택' }))
    await user.click(screen.getByRole('menuitemradio', { name: '주점' }))
    expect(await screen.findByText('총 0곳')).toBeVisible()
    expect(screen.queryByText('총 12곳')).not.toBeInTheDocument()
  })

  it('식당 상세에서 돌아오면 추가 페이지·정렬·분류와 내부 스크롤을 복원한다', async () => {
    vi.mocked(getCollection).mockResolvedValue({
      collectionId: 8,
      name: '여행',
      savedCount: 100,
    })
    vi.mocked(getSavedRestaurants).mockImplementation(async (_id, params) =>
      params?.cursor
        ? {
            content: [{ restaurantId: 56, name: '라떼' }],
            totalCount: 12,
            hasNext: false,
          }
        : {
            content: [{ restaurantId: 55, name: '커피' }],
            totalCount: 12,
            hasNext: true,
            nextCursor: 'next',
          },
    )
    const { user, router } = setup(
      '/saved/collections/8?sort=rating&category=cafe',
    )
    expect(await screen.findByRole('button', { name: '커피' })).toBeVisible()
    await waitFor(() => expect(observers.size).toBeGreaterThan(0))
    await intersect()
    expect(await screen.findByRole('button', { name: '라떼' })).toBeVisible()
    expect(screen.getByText('총 12곳')).toBeVisible()
    screen.getByRole('region', { name: '저장 식당 목록' }).scrollTop = 312
    await user.click(screen.getByRole('button', { name: '라떼' }))
    expect(await screen.findByText('식당 상세')).toBeVisible()
    await act(async () => {
      await router.navigate(-1)
    })
    expect(await screen.findByRole('button', { name: '라떼' })).toBeVisible()
    expect(
      screen.getByRole('region', { name: '저장 식당 목록' }).scrollTop,
    ).toBe(312)
    expect(router.state.location.search).toBe('?sort=rating&category=cafe')
  })

  it('비로그인 상태에서는 내 컬렉션 목록을 요청하지 않는다', () => {
    clearAuthSession()
    setup('/saved')
    expect(getCollection).not.toHaveBeenCalled()
    expect(getCollections).not.toHaveBeenCalled()
    expect(getSavedRestaurants).not.toHaveBeenCalled()
  })
  it('비로그인 공개 상세는 조회하고 소유자 캐시·편집 동작은 사용하지 않는다', async () => {
    clearAuthSession()
    vi.mocked(getCollection).mockResolvedValue({
      collectionId: 8,
      name: '공개 여행',
      owner: false,
      savedCount: 1,
    })
    vi.mocked(getSavedRestaurants).mockResolvedValue({
      content: [{ restaurantId: 55, name: '공개 식당' }],
      hasNext: false,
    })
    const actions = vi.fn(() => <button>편집하기</button>)
    const { client } = setup('/saved/collections/8', {
      renderDetailActions: actions,
      renderRestaurantActions: actions,
    })
    client.setQueryData(collectionQueryKeys.detail(8), {
      collectionId: 8,
      name: '이전 회원의 비공개 정보',
      owner: true,
    })
    expect(
      await screen.findByRole('heading', { name: '공개 여행' }),
    ).toBeVisible()
    expect(
      await screen.findByRole('button', { name: '공개 식당' }),
    ).toBeVisible()
    expect(
      screen.queryByText('이전 회원의 비공개 정보'),
    ).not.toBeInTheDocument()
    expect(getCollections).not.toHaveBeenCalled()
    expect(actions).not.toHaveBeenCalled()
  })

  it('공개 상세 재조회가 404이면 이전 이름·식당을 더 이상 표시하지 않는다', async () => {
    clearAuthSession()
    vi.mocked(getCollection).mockResolvedValue({
      collectionId: 8,
      name: '공개 여행',
      owner: false,
    })
    vi.mocked(getSavedRestaurants).mockResolvedValue({
      content: [{ restaurantId: 55, name: '공개 식당' }],
      hasNext: false,
    })
    const { client } = setup('/saved/collections/8')
    expect(
      await screen.findByRole('button', { name: '공개 식당' }),
    ).toBeVisible()
    vi.mocked(getCollection).mockRejectedValue(new HttpStatusError(404))
    await act(async () => {
      await client.invalidateQueries({
        queryKey: collectionQueryKeys.details(),
      })
    })
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: '공개 여행' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '공개 식당' }),
    ).not.toBeInTheDocument()
  })
})
