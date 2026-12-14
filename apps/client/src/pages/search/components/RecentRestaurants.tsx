import { Button } from '@hashi/hds-ui'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import { useAccountRecentRestaurants } from '@/features/recentRestaurants/queries/recentRestaurantQueries'
import { useDeleteRecentRestaurant } from '@/features/recentRestaurants/hooks/useRecentRestaurantActions'
import { CancelIcon } from '@hashi/hds-icons'
import { IconButton, Thumbnail } from '@hashi/hds-ui'
import { useQueries } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { getRestaurantDetailPath } from '@/app/router/routePaths'
import { restaurantSummaryQueryOptions } from '@/features/restaurantDetail/queries/restaurantDetailQueryOptions'
import {
  removeRecentRestaurants,
  useRecentRestaurants,
} from '@/features/recentRestaurants/recentRestaurants'
import { checkIsNotFoundError } from '@/shared/api'
import { createListReturnStore, useListReturnRestoration } from '@/shared/hooks'

const recentRestaurantsReturnStore = createListReturnStore()

export const RecentRestaurants = ({
  pageReady = true,
}: {
  pageReady?: boolean
}) => {
  const { key: locationKey } = useLocation()
  const scroller = useRef<HTMLDivElement>(null)
  const { isAuthenticated } = useAuthStatus()
  const account = useAccountRecentRestaurants()
  const deletion = useDeleteRecentRestaurant()
  const deviceRestaurants = useRecentRestaurants()
  const accountCards = account.data?.pages[0]?.content ?? []
  const restaurants = isAuthenticated
    ? accountCards.map((item) => ({ id: item.restaurantId, name: item.name }))
    : deviceRestaurants
  const remove = (ids?: number[]) => {
    if (isAuthenticated) deletion.remove(ids?.[0])
    else removeRecentRestaurants(ids ?? restaurants.map(({ id }) => id))
  }
  const { missingIds, summaries } = useQueries({
    queries: (isAuthenticated ? [] : restaurants).map(({ id }) => ({
      ...restaurantSummaryQueryOptions(id),
      throwOnError: false,
    })),
    combine: (queries) => ({
      summaries: queries.map((query) => query.data),
      missingIds: (isAuthenticated ? [] : restaurants).flatMap(
        ({ id }, index) =>
          checkIsNotFoundError(queries[index].error) ? [id] : [],
      ),
    }),
  })
  useEffect(() => {
    if (!isAuthenticated && missingIds.length > 0)
      removeRecentRestaurants(missingIds)
  }, [isAuthenticated, missingIds])

  const visibleRestaurants = restaurants.filter(
    ({ id }) => !missingIds.includes(id),
  )
  const hasRestaurants = visibleRestaurants.length > 0
  const { capture } = useListReturnRestoration({
    locationKey,
    ready: pageReady && hasRestaurants,
    store: recentRestaurantsReturnStore,
    target: 'page',
    horizontalRef: scroller,
  })
  if (isAuthenticated && !account.data && account.isPending)
    return <p role="status">최근 본 맛집을 불러오고 있어요.</p>
  if (isAuthenticated && !account.data && account.isError)
    return (
      <section aria-label="최근 본 맛집">
        <p role="alert">정보를 불러오는 중 문제가 발생했어요.</p>
        <Button
          variant="neutral"
          size="sm"
          onClick={() => {
            void account.refetch()
          }}
        >
          다시 시도하기
        </Button>
      </section>
    )
  if (visibleRestaurants.length === 0) return null

  return (
    <section className="-mt-1.5" aria-labelledby="recent-restaurants-title">
      <div className="mb-4 flex h-4.5 items-center justify-between">
        <h2
          id="recent-restaurants-title"
          className="typo-sub-header-3 text-primary-200"
        >
          최근 본 맛집
        </h2>
        <button
          type="button"
          aria-label="최근 본 맛집 전체 삭제"
          className="typo-body-7 text-cool-gray-500"
          disabled={isAuthenticated && deletion.isPending}
          onClick={() => remove()}
        >
          전체 삭제
        </button>
      </div>
      <div
        ref={scroller}
        className="-mx-5 [scrollbar-width:none] overflow-x-auto px-5 [&::-webkit-scrollbar]:hidden"
      >
        <ul className="flex w-max gap-4">
          {visibleRestaurants.map(({ id, name }) => {
            const card = accountCards.find((item) => item.restaurantId === id)
            const summary = isAuthenticated
              ? card && {
                  address: card.area,
                  foodCategory: card.foodCategory,
                  thumbnailUrl: card.imageUrls?.[0],
                  imageUrls: card.imageUrls ?? [],
                }
              : summaries.find((item) => item?.restaurantId === id)
            return (
              <li
                className="border-primary-100 border-r pr-4 last:border-r-0 last:pr-0"
                key={id}
              >
                <div className="relative">
                  <Link
                    aria-label={name}
                    className="flex w-26.5 flex-col gap-3.25 text-left focus-visible:outline-2"
                    to={getRestaurantDetailPath(String(id))}
                    onClick={(event) => {
                      if (
                        !event.defaultPrevented &&
                        event.button === 0 &&
                        !event.altKey &&
                        !event.ctrlKey &&
                        !event.metaKey &&
                        !event.shiftKey
                      ) {
                        capture()
                      }
                    }}
                  >
                    <Thumbnail
                      alt=""
                      className="h-20 w-full rounded-[3px]"
                      src={summary?.thumbnailUrl || summary?.imageUrls[0]}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-20 rounded-[3px] bg-linear-to-b from-black/30 to-transparent"
                    />
                    <span className="flex w-full min-w-0 flex-col gap-1">
                      <span className="typo-caption-1 text-warm-gray-300 flex h-3.5 w-full items-center font-medium">
                        {summary?.address && (
                          <span
                            className="min-w-0 flex-1 truncate"
                            title={summary.address}
                          >
                            {summary.address}
                          </span>
                        )}
                        {summary?.address && summary.foodCategory && (
                          <span className="shrink-0 whitespace-pre"> · </span>
                        )}
                        {summary?.foodCategory && (
                          <span className="max-w-18 shrink-0 truncate">
                            {summary.foodCategory}
                          </span>
                        )}
                      </span>
                      <span className="typo-body-6 text-primary-200 block w-full truncate">
                        {name}
                      </span>
                    </span>
                  </Link>
                  <IconButton
                    aria-label={`${name} 최근 본 이력 삭제`}
                    className="absolute top-1 right-1 size-4 text-white"
                    size="xs"
                    disabled={isAuthenticated && deletion.isPending}
                    onClick={() => remove([id])}
                  >
                    <CancelIcon className="size-4" />
                  </IconButton>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
