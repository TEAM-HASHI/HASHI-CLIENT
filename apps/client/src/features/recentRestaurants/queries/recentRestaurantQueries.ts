import { captureError } from '@/shared/lib/sentry'
import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query'
import { useEffect, useSyncExternalStore } from 'react'
import {
  getAccountRecentRestaurants,
  type RecentRestaurantPage,
} from '@/features/recentRestaurants/api/recentRestaurantsApi'
import {
  mergeDeviceRecentRestaurants,
  assertRecentRestaurantSession,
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
export const useRecentRestaurantSessionSync = (dataUpdatedAt = 0) => {
  const session = useRecentRestaurantSessionVersion()
  const { isAuthenticated } = useAuthStatus()
  const client = useQueryClient()
  useEffect(() => {
    if (!isAuthenticated) return
    void mergeDeviceRecentRestaurants(session)
      .then((merged) => {
        if (merged && session === getAuthSessionVersion())
          return client.invalidateQueries({
            queryKey: recentRestaurantQueryKeys.list(session),
          })
      })
      .catch((error: unknown) => {
        if (session === getAuthSessionVersion()) captureError(error)
      })
  }, [client, isAuthenticated, session, dataUpdatedAt])
}

export const useAccountRecentRestaurants = (
  seed?: ListReturnQuerySeed<RecentRestaurantsData>,
) => {
  const session = useRecentRestaurantSessionVersion()
  const { isAuthenticated } = useAuthStatus()
  const query = useInfiniteQuery({
    ...recentRestaurantsQueryOptions(session),
    ...seed,
    enabled: isAuthenticated,
  })
  useRecentRestaurantSessionSync(query.dataUpdatedAt)
  return query
}
