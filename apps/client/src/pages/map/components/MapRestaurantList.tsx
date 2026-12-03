import { Button } from '@hashi/hds-ui'
import { cn } from '@/shared/utils'
import emptySearch from '@/shared/assets/images/empty-search.svg'
import { useInfiniteScrollTrigger } from '@/shared/hooks/useInfiniteScrollTrigger'

import { MapRestaurantCard } from '@/pages/map/components/MapRestaurantCard'
import { MapStatusView } from '@/pages/map/components/MapStatusView'
import type { MapRestaurant } from '@/pages/map/types'

interface MapRestaurantListProps {
  restaurants: MapRestaurant[]
  filtered: boolean
  onSelect: (id: string) => void
  onSave: (restaurantId: string) => void
  status?: 'loading' | 'success' | 'error'
  onRetry?: () => void
  retryDisabled?: boolean
  errorMessage?: string
  nextCursor?: string
  nextError?: boolean
  loadingNext?: boolean
  onLoadNext?: () => void
  active?: boolean
  showEmptyState?: boolean
  emptyStateExpanded?: boolean
  onRequestReservation?: () => void
}

export const MapRestaurantList = ({
  restaurants,
  filtered,
  onSelect,
  onSave,
  status = 'success',
  onRetry,
  retryDisabled,
  errorMessage,
  nextCursor,
  nextError,
  loadingNext,
  onLoadNext,
  active = true,
  showEmptyState = false,
  emptyStateExpanded = false,
  onRequestReservation,
}: MapRestaurantListProps) => {
  const sentinelRef = useInfiniteScrollTrigger<HTMLDivElement>({
    enabled:
      active &&
      status === 'success' &&
      !!nextCursor &&
      !nextError &&
      !!onLoadNext,
    isLoading: loadingNext,
    rootMargin: '0px',
    onIntersect: () => onLoadNext?.(),
  })
  return (
    <div
      className={cn(
        'px-5 pb-5',
        showEmptyState && 'flex min-h-full items-start justify-center',
        showEmptyState &&
          (emptyStateExpanded ? 'pt-[min(159px,20dvh)]' : 'pt-4.25'),
      )}
      aria-busy={status === 'loading' || loadingNext || undefined}
      data-map-list=""
    >
      {status === 'loading' ? (
        <div className="py-[67px]">
          <MapStatusView loading message="식당 목록을 불러오고 있어요." />
        </div>
      ) : status === 'error' ? (
        <div className="py-[67px]">
          <MapStatusView
            message={errorMessage ?? '식당 목록을 불러오지 못했어요.'}
            onRetry={onRetry}
            retryDisabled={retryDisabled}
          />
        </div>
      ) : restaurants.length ? (
        <ul aria-label="식당 검색 결과">
          {restaurants.map((restaurant, index) => (
            <li key={restaurant.id}>
              <MapRestaurantCard
                restaurant={restaurant}
                rank={filtered ? undefined : index + 1}
                onSelect={() => onSelect(restaurant.id)}
                onSave={() => onSave(restaurant.id)}
              />
            </li>
          ))}
        </ul>
      ) : showEmptyState ? (
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-4.5 h-[73.003px] w-[93.125px]">
            <img
              src={emptySearch}
              alt=""
              width={94}
              height={77}
              className="absolute -top-[2.848px] left-0 max-w-none"
            />
          </div>
          <h2 className="typo-header-3 text-primary-200 leading-[1.5]">
            조건에 맞는 맛집이 없어요
          </h2>
          <p className="typo-body-6 text-cool-gray-500 mt-3.5 leading-[1.36]">
            찾으시는 식당이 있다면
            <br />
            어디든 예약을 요청해 보세요.
          </p>
          <Button
            size="lg"
            className="bg-cool-gray-900 mt-5.5 w-38"
            onClick={onRequestReservation}
          >
            어디든 예약 요청
          </Button>
        </div>
      ) : null}
      {status === 'success' &&
        (nextCursor || nextError) &&
        (nextError ? (
          <div className="flex min-h-68 items-center justify-center">
            <MapStatusView
              message="식당 목록을 불러오지 못했어요."
              onRetry={onLoadNext}
              retryDisabled={retryDisabled}
            />
          </div>
        ) : (
          <div ref={sentinelRef} className="min-h-px">
            {loadingNext && (
              <MapStatusView loading message="식당 목록을 불러오고 있어요." />
            )}
          </div>
        ))}
    </div>
  )
}
