import { request } from '@/shared/api/request'
import type { components } from '@/shared/api/generated/openapi'

export type RecentRestaurantCard = components['schemas']['Card'] & {
  restaurantId: number
  name: string
  saved: boolean
  saveCount: number
}
export type RecentRestaurantPage = {
  content: RecentRestaurantCard[]
  hasNext: boolean
  nextCursor?: string | null
}
export type RecentRestaurantVisit = components['schemas']['Visit']
const path = 'api/v1/users/me/recent-restaurants'

export const getAccountRecentRestaurants = async (
  cursor?: string | null,
  signal?: AbortSignal,
): Promise<RecentRestaurantPage> => {
  const data = await request<components['schemas']['RecentRestaurantPage']>(
    path,
    {
      ...(cursor && { searchParams: { cursor } }),
      signal,
    },
  )
  if (
    !data ||
    !Array.isArray(data.content) ||
    typeof data.hasNext !== 'boolean' ||
    (data.hasNext && data.content.length === 0) ||
    (data.hasNext &&
      (typeof data.nextCursor !== 'string' ||
        !data.nextCursor ||
        data.nextCursor === cursor)) ||
    !data.content.every(
      (item) =>
        Number.isSafeInteger(item.restaurantId) &&
        Number(item.restaurantId) > 0 &&
        typeof item.name === 'string' &&
        !!item.name.trim() &&
        (item.rating == null ||
          (typeof item.rating === 'number' &&
            Number.isFinite(item.rating) &&
            item.rating >= 0)) &&
        (item.imageUrls == null ||
          (Array.isArray(item.imageUrls) &&
            item.imageUrls.every((url) => typeof url === 'string'))) &&
        typeof item.saved === 'boolean' &&
        Number.isSafeInteger(item.saveCount) &&
        Number(item.saveCount) >= 0,
    )
  ) {
    throw new Error(
      'Invalid API response data: GET /users/me/recent-restaurants',
    )
  }
  return data as RecentRestaurantPage
}

export const deleteAccountRecentRestaurants = (
  restaurantId?: number,
  signal?: AbortSignal,
) => {
  if (
    restaurantId !== undefined &&
    (!Number.isSafeInteger(restaurantId) || restaurantId <= 0)
  )
    throw new Error('Invalid restaurantId')
  return request<null>(
    `${path}${restaurantId === undefined ? '' : `/${restaurantId}`}`,
    { method: 'delete', signal },
  )
}
export const mergeAccountRecentRestaurants = (
  visits: RecentRestaurantVisit[],
  signal?: AbortSignal,
) =>
  request<null>(`${path}/merge`, { method: 'post', json: { visits }, signal })
