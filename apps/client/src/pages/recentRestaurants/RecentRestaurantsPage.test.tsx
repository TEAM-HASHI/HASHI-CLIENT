import { mockIntersectionObserver } from '@/test/mockIntersectionObserver'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryRouter,
  RouterProvider,
  useNavigate,
} from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { RecentRestaurantsPage } from '@/pages/recentRestaurants/RecentRestaurantsPage'
import {
  getAccountRecentRestaurants,
  deleteAccountRecentRestaurants,
} from '@/features/recentRestaurants/api/recentRestaurantsApi'
import type { RecentRestaurantCard } from '@/features/recentRestaurants/api/recentRestaurantsApi'
import {
  startAuthenticatedSession,
  clearAuthSession,
} from '@/shared/auth/authSession'
vi.mock('@/features/recentRestaurants/api/recentRestaurantsApi', () => ({
  getAccountRecentRestaurants: vi.fn(),
  deleteAccountRecentRestaurants: vi.fn(),
  mergeAccountRecentRestaurants: vi.fn(),
}))
const cards = Array.from({ length: 20 }, (_, i) => ({
  restaurantId: i + 1,
  name: `식당 ${i + 1}`,
  rating: 4.8,
  area: '도쿄',
  foodCategory: '돈카츠',
  imageUrls: [`https://example.com/${i + 1}.jpg`],
  saveCount: 0,
  saved: false,
}))
let rows: RecentRestaurantCard[]
let intersection: ReturnType<typeof mockIntersectionObserver>
beforeEach(() => {
  localStorage.clear()
  startAuthenticatedSession('session', 1)
  rows = [...cards]
  vi.mocked(getAccountRecentRestaurants).mockImplementation(async (cursor) => ({
    content: rows.slice(cursor ? 10 : 0, cursor ? 20 : 10),
    hasNext: !cursor && rows.length > 10,
    nextCursor: !cursor && rows.length > 10 ? 'opaque/10' : null,
  }))
  vi.mocked(deleteAccountRecentRestaurants).mockImplementation(async (id) => {
    rows = id ? rows.filter((row) => row.restaurantId !== id) : []
    return null
  })
  intersection = mockIntersectionObserver()
})
afterEach(() => {
  cleanup()
  clearAuthSession()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
})
const Detail = () => {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>목록 복귀</button>
}
const setup = () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false, onError: () => {} },
    },
  })
  const router = createMemoryRouter(
    [
      {
        path: '/mypage/recent-restaurants',
        element: <RecentRestaurantsPage />,
      },
      { path: '/restaurants/:restaurantId', element: <Detail /> },
      { path: '/mypage', element: <p>마이 화면</p> },
    ],
    { initialEntries: ['/mypage/recent-restaurants'] },
  )
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, client, user: userEvent.setup() }
}
it.each(['card', 'photo'] as const)(
  'loads opaque-cursor pages and restores loaded rows and scroll after %s detail navigation',
  async (source) => {
    const page = document.createElement('main')
    page.dataset.pageScroll = ''
    page.scrollTo = vi.fn((options?: ScrollToOptions | number) => {
      page.scrollTop = typeof options === 'object' ? (options.top ?? 0) : 0
    })
    document.body.append(page)
    try {
      const { router, user } = setup()
      await screen.findByRole('button', { name: '식당 10 상세 보기' })
      await waitFor(() => expect(intersection.observe).toHaveBeenCalled())
      intersection.triggerIntersect()
      await screen.findByRole('button', { name: '식당 20 상세 보기' })
      expect(getAccountRecentRestaurants).toHaveBeenLastCalledWith(
        'opaque/10',
        expect.any(AbortSignal),
      )
      await act(async () => {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        )
      })
      page.scrollTop = 960
      fireEvent.scroll(page)
      await user.click(
        source === 'card'
          ? screen.getByRole('button', { name: '식당 20 상세 보기' })
          : screen.getByAltText('식당 20 사진 1'),
      )
      expect(router.state.location.pathname).toBe('/restaurants/20')
      page.scrollTop = 0
      await user.click(screen.getByRole('button', { name: '목록 복귀' }))
      expect(
        await screen.findByRole('button', { name: '식당 20 상세 보기' }),
      ).toBeVisible()
      await waitFor(() => expect(page.scrollTop).toBe(960))
    } finally {
      page.remove()
    }
  },
)
it('opens the existing collection save flow without navigating to detail', async () => {
  const { router, user } = setup()
  await screen.findByRole('button', { name: '식당 1 저장' })
  await user.click(screen.getByRole('button', { name: '식당 1 저장' }))
  expect(router.state.location.pathname).toBe('/mypage/recent-restaurants')
  expect(router.state.location.state.collectionSaveRestaurantId).toBe('1')
})
it('keeps rows on delete failure and retries individual and account-wide deletion separately', async () => {
  const { user } = setup()
  await screen.findByRole('button', { name: '식당 1 이력 삭제' })
  vi.mocked(deleteAccountRecentRestaurants).mockRejectedValueOnce(
    new Error('offline'),
  )
  await user.click(screen.getByRole('button', { name: '식당 1 이력 삭제' }))
  await waitFor(() =>
    expect(deleteAccountRecentRestaurants).toHaveBeenCalledTimes(1),
  )
  expect(screen.getByRole('button', { name: '식당 1 상세 보기' })).toBeVisible()
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '전체 삭제' })).toBeEnabled(),
  )
  await user.click(screen.getByRole('button', { name: '식당 1 이력 삭제' }))
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: '식당 1 상세 보기' }),
    ).not.toBeInTheDocument(),
  )
  await user.click(screen.getByRole('button', { name: '전체 삭제' }))
  expect(await screen.findByText('아직 둘러본 맛집이 없어요')).toBeVisible()
  expect(deleteAccountRecentRestaurants).toHaveBeenLastCalledWith(undefined)
})
it('retries initial failure and returns to My Page from an empty result', async () => {
  vi.mocked(getAccountRecentRestaurants)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ content: [], hasNext: false })
  const { router, user } = setup()
  await user.click(await screen.findByRole('button', { name: '다시 시도하기' }))
  await screen.findByText('아직 둘러본 맛집이 없어요')
  expect(
    screen.queryByRole('button', { name: '전체 삭제' }),
  ).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '뒤로가기' }))
  expect(router.state.location.pathname).toBe('/mypage')
})

it('stops at fifty account records even if the server reports another page', async () => {
  const available = Array.from({ length: 60 }, (_, index) => ({
    ...cards[0],
    restaurantId: index + 1,
    name: `식당 ${index + 1}`,
  }))
  vi.mocked(getAccountRecentRestaurants).mockImplementation(async (cursor) => {
    const page = cursor ? Number(cursor.split('/')[1]) : 0
    return {
      content: available.slice(page * 10, page * 10 + 10),
      hasNext: true,
      nextCursor: `opaque/${page + 1}`,
    }
  })
  const { client } = setup()
  for (let page = 1; page <= 5; page++) {
    await screen.findByRole('button', { name: `식당 ${page * 10} 상세 보기` })
    await waitFor(() => expect(client.isFetching()).toBe(0))
    if (page < 5) intersection.triggerIntersect()
  }
  expect(getAccountRecentRestaurants).toHaveBeenCalledTimes(5)
  expect(
    screen.queryByRole('button', { name: '식당 51 상세 보기' }),
  ).not.toBeInTheDocument()
})
