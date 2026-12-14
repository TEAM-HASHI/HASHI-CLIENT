import {
  startAuthenticatedSession,
  clearAuthSession,
} from '@/shared/auth/authSession'
import {
  getAccountRecentRestaurants,
  deleteAccountRecentRestaurants,
  mergeAccountRecentRestaurants,
} from '@/features/recentRestaurants/api/recentRestaurantsApi'
vi.mock('@/features/recentRestaurants/api/recentRestaurantsApi', () => ({
  getAccountRecentRestaurants: vi.fn(),
  deleteAccountRecentRestaurants: vi.fn(),
  mergeAccountRecentRestaurants: vi.fn(),
}))
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { getRestaurantSummary } from '@/features/restaurantDetail/api/getRestaurantSummary'
import {
  getRecentRestaurants,
  saveRecentRestaurant,
} from '@/features/recentRestaurants/recentRestaurants'
import { RecentRestaurants } from '@/pages/search/components/RecentRestaurants'
import { HttpStatusError } from '@/shared/api/apiError'

vi.mock('@/features/restaurantDetail/api/getRestaurantSummary', () => ({
  getRestaurantSummary: vi.fn(),
}))

afterEach(() => {
  cleanup()
  clearAuthSession()
  localStorage.clear()
  vi.resetAllMocks()
})

it('removes only confirmed missing restaurants and preserves temporary failures', async () => {
  saveRecentRestaurant({ id: 1, name: '삭제된 식당' })
  saveRecentRestaurant({ id: 2, name: '일시 오류 식당' })
  localStorage.setItem('hashi:search:recent-keywords', JSON.stringify(['라멘']))
  vi.mocked(getRestaurantSummary).mockImplementation(async (id) => {
    throw new HttpStatusError(id === 1 ? 404 : 500)
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RecentRestaurants />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  await waitFor(() =>
    expect(getRecentRestaurants().map(({ id }) => id)).toEqual([2]),
  )
  expect(
    screen.getByRole('link', { name: '일시 오류 식당' }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: '최근 본 맛집 전체 삭제' }),
  ).toBeInTheDocument()
  expect(localStorage.getItem('hashi:search:recent-keywords')).toBe(
    JSON.stringify(['라멘']),
  )
})

it('shows summary image and category and opens the selected restaurant', async () => {
  saveRecentRestaurant({ id: 3, name: '스시 하루' })
  vi.mocked(getRestaurantSummary).mockResolvedValue({
    restaurantId: 3,
    name: '스시 하루',
    address: '일본 도쿄도 주오구',
    foodCategory: '스시',
    thumbnailUrl: 'https://example.com/sushi.jpg',
    imageUrls: [],
    reservationFee: 0,
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<RecentRestaurants />} />
          <Route path="/restaurants/3" element={<p>식당 상세 화면</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  expect(await screen.findByText('스시')).toBeInTheDocument()
  expect(screen.getByText('일본 도쿄도 주오구')).toBeInTheDocument()
  const card = screen.getByRole('link', { name: '스시 하루' })
  expect(card).toHaveAttribute('href', '/restaurants/3')
  expect(card.querySelector('img')).toHaveAttribute(
    'src',
    'https://example.com/sushi.jpg',
  )
  fireEvent.click(card)
  expect(screen.getByText('식당 상세 화면')).toBeInTheDocument()
  client.clear()
})

it('deletes one restaurant without navigation, persists it and clears only restaurant history', async () => {
  saveRecentRestaurant({ id: 1, name: '라멘집' })
  saveRecentRestaurant({ id: 2, name: '스시집' })
  localStorage.setItem('hashi:search:recent-keywords', JSON.stringify(['라멘']))
  vi.mocked(getRestaurantSummary).mockImplementation(async (restaurantId) => ({
    restaurantId,
    name: '식당',
    address: '',
    foodCategory: '',
    imageUrls: [],
    reservationFee: 0,
  }))
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const show = () =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<RecentRestaurants />} />
            <Route path="/restaurants/:id" element={<p>식당 상세 화면</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
  const view = show()
  fireEvent.click(
    screen.getByRole('button', { name: '스시집 최근 본 이력 삭제' }),
  )
  expect(screen.queryByText('식당 상세 화면')).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: '스시집' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: '라멘집' })).toBeInTheDocument()
  expect(getRecentRestaurants().map(({ id }) => id)).toEqual([1])
  view.unmount()
  show()
  expect(screen.queryByRole('link', { name: '스시집' })).not.toBeInTheDocument()
  fireEvent.click(
    screen.getByRole('button', { name: '최근 본 맛집 전체 삭제' }),
  )
  expect(getRecentRestaurants()).toEqual([])
  expect(
    screen.queryByRole('heading', { name: '최근 본 맛집' }),
  ).not.toBeInTheDocument()
  expect(localStorage.getItem('hashi:search:recent-keywords')).toBe(
    JSON.stringify(['라멘']),
  )
  client.clear()
})

it('uses account cards without detail reads and deletes the whole account history from search', async () => {
  saveRecentRestaurant({ id: 99, name: '기기 이력' })
  startAuthenticatedSession('account', 1)
  const card = {
    restaurantId: 1,
    name: '계정 식당',
    area: '도쿄',
    foodCategory: '초밥',
    imageUrls: [],
    rating: 0,
    saveCount: 0,
    saved: false,
  }
  vi.mocked(mergeAccountRecentRestaurants).mockResolvedValue(null)
  vi.mocked(getAccountRecentRestaurants).mockResolvedValue({
    content: [card],
    hasNext: false,
  })
  vi.mocked(deleteAccountRecentRestaurants).mockImplementation(async () => {
    vi.mocked(getAccountRecentRestaurants).mockResolvedValue({
      content: [],
      hasNext: false,
    })
    return null
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RecentRestaurants />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  expect(await screen.findByRole('link', { name: '계정 식당' })).toBeVisible()
  expect(
    screen.queryByRole('link', { name: '기기 이력' }),
  ).not.toBeInTheDocument()
  expect(getRestaurantSummary).not.toHaveBeenCalled()
  fireEvent.click(
    screen.getByRole('button', { name: '최근 본 맛집 전체 삭제' }),
  )
  await waitFor(() =>
    expect(
      screen.queryByRole('link', { name: '계정 식당' }),
    ).not.toBeInTheDocument(),
  )
  expect(deleteAccountRecentRestaurants).toHaveBeenCalledWith(undefined)
})
it('does not fall back to device history when the account request fails', async () => {
  vi.mocked(getAccountRecentRestaurants).mockRejectedValue(
    new Error('account offline'),
  )
  saveRecentRestaurant({ id: 99, name: '기기 이력' })
  startAuthenticatedSession('account', 1)
  vi.mocked(mergeAccountRecentRestaurants).mockRejectedValue(
    new Error('offline'),
  )
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RecentRestaurants />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  expect(
    await screen.findByRole('button', { name: '다시 시도하기' }),
  ).toBeVisible()
  expect(
    screen.queryByRole('link', { name: '기기 이력' }),
  ).not.toBeInTheDocument()
  expect(getRecentRestaurants()).toHaveLength(1)
})

it('can read and delete account history while the device merge fails', async () => {
  saveRecentRestaurant({ id: 1, name: '기기 이력' })
  startAuthenticatedSession('account', 1)
  vi.mocked(mergeAccountRecentRestaurants).mockRejectedValue(
    new Error('merge offline'),
  )
  const card = {
    restaurantId: 1,
    name: '계정 식당',
    imageUrls: [],
    saved: false,
    saveCount: 0,
  }
  vi.mocked(getAccountRecentRestaurants).mockResolvedValue({
    content: [card],
    hasNext: false,
  })
  vi.mocked(deleteAccountRecentRestaurants).mockImplementation(async () => {
    vi.mocked(getAccountRecentRestaurants).mockResolvedValue({
      content: [],
      hasNext: false,
    })
    return null
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RecentRestaurants />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  expect(await screen.findByRole('link', { name: '계정 식당' })).toBeVisible()
  expect(getRecentRestaurants()).toHaveLength(1)
  fireEvent.click(
    screen.getByRole('button', { name: '계정 식당 최근 본 이력 삭제' }),
  )
  await waitFor(() =>
    expect(
      screen.queryByRole('link', { name: '계정 식당' }),
    ).not.toBeInTheDocument(),
  )
  expect(deleteAccountRecentRestaurants).toHaveBeenCalledWith(1)
  expect(getRecentRestaurants()).toEqual([])
  client.clear()
})
