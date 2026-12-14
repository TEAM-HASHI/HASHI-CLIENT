import { Tabs } from '@hashi/hds-ui'

import { RESTAURANT_DETAIL_TABS } from '@/features/restaurantDetail/constants/restaurantDetailTabs'
import type { RestaurantDetailTab } from '@/features/restaurantDetail/types/restaurantDetail'
import { cn } from '@/shared/utils'

interface RestaurantDetailTabsProps {
  activeTab: RestaurantDetailTab
  reviewCount: number
  photoCount?: number
  adaptiveHeight?: boolean
  onTabChange: (tab: RestaurantDetailTab) => void
}

export const RestaurantDetailTabs = ({
  activeTab,
  reviewCount,
  photoCount,
  adaptiveHeight = false,
  onTabChange,
}: RestaurantDetailTabsProps) => {
  const handleChange = (value: string) => {
    onTabChange(value as RestaurantDetailTab)
  }

  const tabItems = RESTAURANT_DETAIL_TABS.map((item) =>
    item.value === 'review'
      ? { ...item, count: reviewCount }
      : item.value === 'photo'
        ? { ...item, count: photoCount }
        : item,
  )

  return (
    <div className="px-5">
      <Tabs
        className={cn(
          'z-raised relative h-[50px]',
          adaptiveHeight &&
            'ios-large-text:h-auto ios-large-text:min-h-12.5 ios-large-text:items-stretch ios-large-text:[&>button]:flex-wrap ios-large-text:[&>button>span:first-child]:whitespace-normal ios-large-text:[&>button>span:first-child]:wrap-anywhere',
        )}
        items={tabItems}
        onChange={handleChange}
        value={activeTab}
      />
    </div>
  )
}
