import { afterEach, describe, expect, it, vi } from 'vitest'
import { request } from '@/shared/api/request'
import {
  getAccountRecentRestaurants,
  deleteAccountRecentRestaurants,
  mergeAccountRecentRestaurants,
} from '@/features/recentRestaurants/api/recentRestaurantsApi'
vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))
afterEach(() => vi.resetAllMocks())
const card = {
  restaurantId: 1,
  name: '스시',
  rating: 0,
  area: '도쿄',
  foodCategory: '초밥',
  imageUrls: [],
  saveCount: 0,
  saved: false,
}
describe('recent restaurant API contract', () => {
  it('keeps the server cursor opaque and accepts zero values', async () => {
    vi.mocked(request).mockResolvedValue({
      content: [card],
      hasNext: true,
      nextCursor: 'legacy/25',
    })
    expect(
      (await getAccountRecentRestaurants('2026-12-08T12:00:00/30')).content,
    ).toEqual([card])
    expect(request).toHaveBeenCalledWith(
      'api/v1/users/me/recent-restaurants',
      expect.objectContaining({
        searchParams: { cursor: '2026-12-08T12:00:00/30' },
      }),
    )
  })
  it.each([
    null,
    {},
    { content: [], hasNext: true },
    { content: [], hasNext: true, nextCursor: 'same' },
    { content: [{ ...card, restaurantId: 0 }], hasNext: false },
  ])('rejects a broken response instead of an empty success', async (data) => {
    vi.mocked(request).mockResolvedValue(data)
    await expect(getAccountRecentRestaurants('same')).rejects.toThrow()
  })
  it('separates individual and account-wide deletion', async () => {
    vi.mocked(request).mockResolvedValue(null)
    await deleteAccountRecentRestaurants(1)
    await deleteAccountRecentRestaurants()
    expect(request).toHaveBeenNthCalledWith(
      1,
      'api/v1/users/me/recent-restaurants/1',
      expect.objectContaining({ method: 'delete' }),
    )
    expect(request).toHaveBeenNthCalledWith(
      2,
      'api/v1/users/me/recent-restaurants',
      expect.objectContaining({ method: 'delete' }),
    )
  })
  it('merges legacy visits without inventing timestamps', async () => {
    vi.mocked(request).mockResolvedValue(null)
    await mergeAccountRecentRestaurants([{ restaurantId: 1 }])
    expect(request).toHaveBeenCalledWith(
      'api/v1/users/me/recent-restaurants/merge',
      expect.objectContaining({
        method: 'post',
        json: { visits: [{ restaurantId: 1 }] },
      }),
    )
  })
})
