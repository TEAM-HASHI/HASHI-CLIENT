import { NextIcon, StarFillIcon } from '@hashi/hds-icons'
import { ImageFallback } from '@hashi/hds-ui'

import type { AlternativeRestaurant } from '@/pages/reservationAlternatives/api/types'
import { mapRestaurantSummaryToRestaurant } from '@/features/restaurantList/utils/mapRestaurantSummaryToRestaurant'

const MAX_ALTERNATIVE_COUNT = 3

type AlternativeRestaurantListProps = {
  restaurants: AlternativeRestaurant[]
  onSelect: (restaurantId: number) => void
}

export const AlternativeRestaurantList = ({
  restaurants,
  onSelect,
}: AlternativeRestaurantListProps) => {
  if (restaurants.length === 0) return null

  return (
    <section className="mt-10 px-5" aria-labelledby="alternatives-heading">
      <h2
        className="typo-sub-header-1 text-cool-gray-900 mb-4"
        id="alternatives-heading"
      >
        이런 식당은 어떠세요?
      </h2>
      <ul className="ring-warm-gray-50 divide-warm-gray-50 divide-y rounded-[20px] px-4.5 py-1 ring-1 ring-inset">
        {restaurants.slice(0, MAX_ALTERNATIVE_COUNT).map((restaurant) => {
          const mapped = mapRestaurantSummaryToRestaurant({
            ...restaurant,
            imageUrls: restaurant.imageUrls ?? undefined,
            rating: restaurant.rating ?? undefined,
          })
          const imageUrl = restaurant.imageUrls?.[0]

          return (
            <li key={restaurant.restaurantId} className="only:py-0.5">
              <button
                className="flex min-h-31 w-full items-center gap-4 py-4 text-left"
                onClick={() => onSelect(restaurant.restaurantId)}
                type="button"
              >
                {imageUrl ? (
                  <img
                    alt=""
                    className="size-23 shrink-0 rounded-[5px] object-cover"
                    src={imageUrl}
                  />
                ) : (
                  <ImageFallback
                    aria-hidden="true"
                    className="size-23 shrink-0 rounded-[5px]"
                    markSize="sm"
                  />
                )}
                <span className="flex min-h-23 min-w-0 flex-1 flex-col">
                  <span className="typo-body-6 text-primary-200 truncate leading-6">
                    {[mapped?.region, mapped?.category]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <span className="typo-sub-header-1 text-cool-gray-900 line-clamp-2 wrap-anywhere">
                    {restaurant.name}
                  </span>
                  {restaurant.rating != null && (
                    <span className="text-cool-gray-900 mt-auto flex items-center gap-0.5">
                      <StarFillIcon
                        aria-hidden="true"
                        className="text-primary-400 size-4"
                      />
                      <span className="typo-body-3">
                        {restaurant.rating.toFixed(1)}
                      </span>
                    </span>
                  )}
                </span>
                <NextIcon
                  aria-hidden="true"
                  className="text-cool-gray-900 size-6 shrink-0"
                />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
