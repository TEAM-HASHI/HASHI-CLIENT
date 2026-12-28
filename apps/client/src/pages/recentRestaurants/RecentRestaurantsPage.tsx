import { Button } from '@hashi/hds-ui'
import { useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '@/app/router/path'
import { getRestaurantDetailPath } from '@/app/router/routePaths'
import { getCollectionSaveState } from '@/features/collection/utils/collectionNavigation'
import {
  useAccountRecentRestaurants,
  type RecentRestaurantsData,
} from '@/features/recentRestaurants/queries/recentRestaurantQueries'
import { useDeleteRecentRestaurant } from '@/features/recentRestaurants/hooks/useRecentRestaurantActions'
import { getRestaurantBusinessHours } from '@/features/restaurantList/utils/formatRestaurantBusinessHours'
import { formatPriceRange } from '@/features/restaurantDetail/utils/createRestaurantDetailViewModel'
import { RecentRestaurantsScreen } from '@/pages/recentRestaurants/components/RecentRestaurantsScreen'
import {
  createListReturnStore,
  getSessionListReturnKey,
  useListReturnRestoration,
} from '@/shared/hooks/useListReturnRestoration'
import { useInfiniteScrollTrigger } from '@/shared/hooks/useInfiniteScrollTrigger'

const returnStore = createListReturnStore<RecentRestaurantsData>()
export const RecentRestaurantsPage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const key = getSessionListReturnKey(location.key)
  const query = useAccountRecentRestaurants(returnStore.querySeed(key))
  const deletion = useDeleteRecentRestaurant()
  const restoration = useListReturnRestoration({
    locationKey: key,
    ready: query.isSuccess,
    store: returnStore,
    target: 'page',
    query: {
      data: query.data,
      dataUpdatedAt: query.dataUpdatedAt,
      fetchNextPage: query.fetchNextPage,
      hasNextPage: query.hasNextPage,
      isError: query.isError,
      isFetching: query.isFetching,
    },
  })
  const seen = new Set<number>()
  const restaurants = (query.data?.pages.flatMap((page) => page.content) ?? [])
    .filter((item) => {
      if (seen.has(item.restaurantId)) return false
      seen.add(item.restaurantId)
      return true
    })
    .slice(0, 50)
    .map((item) => ({
      id: item.restaurantId,
      name: item.name,
      rating: item.rating ?? 0,
      region: item.area ?? '',
      category: item.foodCategory ?? '',
      images: item.imageUrls ?? [],
      saved: item.saved,
      saveCount: item.saveCount,
      hours: getRestaurantBusinessHours(item),
      price: formatPriceRange(item.priceRange),
    }))
  const loadMore = useInfiniteScrollTrigger<HTMLDivElement>({
    enabled:
      query.hasNextPage && !query.isError && !restoration.isRestoringPages,
    isLoading: query.isFetching,
    onIntersect: () =>
      query.fetchNextPage({ cancelRefetch: false }).catch(() => undefined),
  })
  const state =
    restaurants.length > 0
      ? { status: 'success' as const, restaurants }
      : query.isPending
        ? { status: 'loading' as const }
        : query.isError
          ? {
              status: 'error' as const,
              onRetry: () => {
                void query.refetch()
              },
            }
          : { status: 'success' as const, restaurants }
  return (
    <>
      <RecentRestaurantsScreen
        state={state}
        pending={deletion.isPending}
        onBack={() => navigate(ROUTES.mypage, { replace: true })}
        onRestaurantClick={(id) => {
          restoration.capture()
          navigate(getRestaurantDetailPath(String(id)))
        }}
        onSave={(id) =>
          navigate(
            { pathname: location.pathname, search: location.search },
            {
              replace: true,
              state: getCollectionSaveState(location.state, String(id)),
            },
          )
        }
        onDelete={(id) => deletion.remove(id)}
        onDeleteAll={() => deletion.remove()}
      />
      {query.hasNextPage && !query.isError && (
        <div ref={loadMore} aria-hidden="true" className="h-px" />
      )}
      {restaurants.length > 0 && query.isFetchingNextPage && (
        <p role="status" className="typo-body-7 py-4 text-center">
          불러오는 중이에요.
        </p>
      )}
      {restaurants.length > 0 && query.isError && (
        <div role="alert" className="flex flex-col items-center gap-3 py-6">
          <p>추가 식당을 불러오지 못했습니다.</p>
          <Button
            variant="neutral"
            size="sm"
            onClick={() => {
              void (query.isFetchNextPageError
                ? query.fetchNextPage({ cancelRefetch: false })
                : query.refetch())
            }}
          >
            다시 시도
          </Button>
        </div>
      )}
    </>
  )
}
