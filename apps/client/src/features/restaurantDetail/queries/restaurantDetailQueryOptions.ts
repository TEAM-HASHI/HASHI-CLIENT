import {
  getAuthSessionVersion,
  getAuthSessionStatus,
} from '@/shared/auth/authSession'
import { recentRestaurantQueryKeys } from '@/features/recentRestaurants/queries/recentRestaurantQueries'
import {
  type InfiniteData,
  infiniteQueryOptions,
  queryOptions,
} from '@tanstack/react-query'

import { getRandomRestaurantRecommendation } from '@/features/restaurantDetail/api/getRandomRestaurantRecommendation'
import { getRestaurantMain } from '@/features/restaurantDetail/api/getRestaurantMain'
import { getRestaurantMenu } from '@/features/restaurantDetail/api/getRestaurantMenu'
import {
  getRestaurantMenus,
  type RestaurantMenuListData,
} from '@/features/restaurantDetail/api/getRestaurantMenus'
import {
  getRestaurantReviews,
  type RestaurantReviewListData,
} from '@/features/restaurantDetail/api/getRestaurantReviews'
import { getRestaurantStoreInformation } from '@/features/restaurantDetail/api/getRestaurantStoreInformation'
import { getRestaurantSummary } from '@/features/restaurantDetail/api/getRestaurantSummary'
import type { ReviewSortValue } from '@/features/restaurantDetail/constants/restaurantReview'
import { restaurantDetailQueryKeys } from '@/features/restaurantDetail/queries/restaurantDetailQueryKeys'

export const randomRestaurantRecommendationQueryOptions = (
  excludeRestaurantId?: number,
) =>
  queryOptions({
    queryFn: () =>
      getRandomRestaurantRecommendation(
        excludeRestaurantId === undefined ? undefined : { excludeRestaurantId },
      ),
    queryKey:
      restaurantDetailQueryKeys.randomRecommendation(excludeRestaurantId),
  })

export const restaurantMainQueryOptions = (restaurantId: number) =>
  queryOptions({
    queryFn: () => getRestaurantMain(restaurantId),
    queryKey: restaurantDetailQueryKeys.main(restaurantId),
  })

export const restaurantSummaryQueryOptions = (restaurantId: number) =>
  queryOptions({
    queryFn: async ({ client }) => {
      const session = getAuthSessionVersion()
      const recordsHistory = getAuthSessionStatus() === 'authenticated'
      const summary = await getRestaurantSummary(restaurantId)
      if (recordsHistory && session === getAuthSessionVersion()) {
        const queryKey = recentRestaurantQueryKeys.list(session)
        await client.cancelQueries({ queryKey })
        if (session === getAuthSessionVersion())
          await client.invalidateQueries({ queryKey })
      }
      return summary
    },
    queryKey: restaurantDetailQueryKeys.summary(restaurantId),
    retry: false,
    throwOnError: false,
  })

export const restaurantStoreInformationQueryOptions = (restaurantId: number) =>
  queryOptions({
    queryFn: () => getRestaurantStoreInformation(restaurantId),
    queryKey: restaurantDetailQueryKeys.storeInformation(restaurantId),
    retry: false,
    throwOnError: false,
  })

export const restaurantMenuQueryOptions = (
  restaurantId: number,
  menuId: number,
) =>
  queryOptions({
    queryFn: () => getRestaurantMenu({ restaurantId, menuId }),
    queryKey: restaurantDetailQueryKeys.menu(restaurantId, menuId),
  })

export const restaurantMenusInfiniteQueryOptions = (
  restaurantId: number,
  size: number,
  excludeMenuId?: number,
) =>
  infiniteQueryOptions<
    RestaurantMenuListData,
    Error,
    InfiniteData<RestaurantMenuListData, number | undefined>,
    ReturnType<typeof restaurantDetailQueryKeys.menus>,
    number | undefined
  >({
    throwOnError: false,
    queryFn: ({ pageParam, signal }) =>
      getRestaurantMenus({
        restaurantId,
        cursor: pageParam,
        excludeMenuId,
        size,
        signal,
      }),
    queryKey: restaurantDetailQueryKeys.menus(
      restaurantId,
      size,
      excludeMenuId,
    ),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? lastPage.nextCursor : undefined,
  })

export const restaurantReviewsInfiniteQueryOptions = ({
  restaurantId,
  size,
  sort,
}: {
  restaurantId: number
  size: number
  sort: ReviewSortValue
}) =>
  infiniteQueryOptions<
    RestaurantReviewListData,
    Error,
    InfiniteData<RestaurantReviewListData, number | undefined>,
    ReturnType<typeof restaurantDetailQueryKeys.reviews>,
    number | undefined
  >({
    throwOnError: false,
    queryFn: ({ pageParam, signal }) =>
      getRestaurantReviews({
        restaurantId,
        cursor: pageParam,
        size,
        sort,
        signal,
      }),
    queryKey: restaurantDetailQueryKeys.reviews(restaurantId, size, sort),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? lastPage.nextCursor : undefined,
  })
