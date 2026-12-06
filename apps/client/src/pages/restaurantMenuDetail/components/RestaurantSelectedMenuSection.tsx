import { Badge } from '@hashi/hds-ui'

import { RestaurantMenuCurrencyControl } from '@/features/restaurantDetail/components/RestaurantMenuCurrencyControl'
import type { RestaurantMenu } from '@/features/restaurantDetail/types/restaurantDetail'

interface RestaurantSelectedMenuSectionProps {
  menu: RestaurantMenu
}

export const RestaurantSelectedMenuSection = ({
  menu,
}: RestaurantSelectedMenuSectionProps) => {
  return (
    <section className="border-warm-gray-50 border-b-8 p-6">
      <div className="-mr-4 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {menu.isRepresentative && (
            <Badge
              className="typo-caption-5 border-primary-400 text-primary-400 mb-1 h-auto w-fit rounded-full px-1 py-0.5 leading-[1.38]"
              label="대표"
            />
          )}
          <h1 className="typo-header-3 text-primary-200 leading-normal break-words">
            {menu.name}
          </h1>
        </div>
        <RestaurantMenuCurrencyControl informationAbove />
      </div>
      <p className="typo-body-2 text-primary-400 mt-1 flex gap-0.5">
        <span>{menu.priceCurrency}</span>
        <span className="font-semibold">{menu.price}</span>
      </p>
      <p className="typo-long-body-1 text-primary-200 mt-4 break-keep">
        {menu.description}
      </p>
    </section>
  )
}
