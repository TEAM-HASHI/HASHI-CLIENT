import {
  infiniteQueryOptions,
  useInfiniteQuery,
  type InfiniteData,
} from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import {
  getAccountRecentRestaurants,
  type RecentRestaurantPage,
} from '@/features/recentRestaurants/api/recentRestaurantsApi'
import {
  assertRecentRestaurantSession,
  mergeDeviceRecentRestaurants,
} from '@/features/recentRestaurants/recentRestaurantsSync'
import {
  getAuthSessionVersion,
  subscribeAuthSession,
} from '@/shared/auth/authSession'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import type { ListReturnQuerySeed } from '@/shared/hooks/useListReturnRestoration'

export const recentRestaurantQueryKeys = {
  all: ['recentRestaurants'] as const,
  list: (session = getAuthSessionVersion()) =>
    [...recentRestaurantQueryKeys.all, session, 'infinite'] as const,
}
export type RecentRestaurantsData = InfiniteData<
  RecentRestaurantPage,
  string | null
>
export const useRecentRestaurantSessionVersion = () =>
  useSyncExternalStore(
    subscribeAuthSession,
    getAuthSessionVersion,
    getAuthSessionVersion,
  )
export const recentRestaurantsQueryOptions = (
  session = getAuthSessionVersion(),
) =>
  infiniteQueryOptions<
    RecentRestaurantPage,
    Error,
    RecentRestaurantsData,
    ReturnType<typeof recentRestaurantQueryKeys.list>,
    string | null
  >({
    queryKey: recentRestaurantQueryKeys.list(session),
    queryFn: async ({ pageParam, signal }) => {
      await mergeDeviceRecentRestaurants(session)
      assertRecentRestaurantSession(session)
      const data = await getAccountRecentRestaurants(pageParam, signal)
      assertRecentRestaurantSession(session)
      return data
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage, pages) =>
      lastPage.hasNext &&
      pages.reduce((count, page) => count + page.content.length, 0) < 50
        ? lastPage.nextCursor
        : undefined,
    throwOnError: false,
  })
export const useAccountRecentRestaurants = (
  seed?: ListReturnQuerySeed<RecentRestaurantsData>,
) => {
  const session = useRecentRestaurantSessionVersion()
  const { isAuthenticated } = useAuthStatus()
  return useInfiniteQuery({
    ...recentRestaurantsQueryOptions(session),
    ...seed,
    enabled: isAuthenticated,
  })
}
