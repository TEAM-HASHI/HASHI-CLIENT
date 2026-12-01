import type { RestaurantDetailTab } from '@/features/restaurantDetail/types/restaurantDetail'

export type RestaurantMenuDetailSource = 'today' | 'detail' | 'map'

export interface RestaurantDetailLocationState {
  activeTab?: RestaurantDetailTab
  restaurantId?: number
  menuReturnScrollTop?: number
  menuReturnPageCount?: number
}

export interface RestaurantMenuDetailLocationState {
  source?: RestaurantMenuDetailSource
}

export const getRestaurantDetailTabState = (
  state: unknown,
): RestaurantDetailLocationState => {
  if (typeof state !== 'object' || state === null) {
    return {}
  }

  const { activeTab, restaurantId, menuReturnScrollTop, menuReturnPageCount } =
    state as RestaurantDetailLocationState
  const result: RestaurantDetailLocationState = {}
  if (
    activeTab === 'info' ||
    activeTab === 'menu' ||
    activeTab === 'photo' ||
    activeTab === 'review'
  )
    result.activeTab = activeTab
  if (
    typeof restaurantId === 'number' &&
    Number.isSafeInteger(restaurantId) &&
    restaurantId > 0
  ) {
    result.restaurantId = restaurantId
  }
  if (
    activeTab === 'menu' &&
    typeof menuReturnScrollTop === 'number' &&
    Number.isFinite(menuReturnScrollTop) &&
    menuReturnScrollTop >= 0
  ) {
    result.menuReturnScrollTop = menuReturnScrollTop
    if (
      typeof menuReturnPageCount === 'number' &&
      Number.isSafeInteger(menuReturnPageCount) &&
      menuReturnPageCount > 0
    )
      result.menuReturnPageCount = menuReturnPageCount
  }
  return result
}

export const getRestaurantMenuDetailSourceState = (
  state: unknown,
): RestaurantMenuDetailLocationState => {
  if (typeof state !== 'object' || state === null || !('source' in state)) {
    return {}
  }

  const source = (state as RestaurantMenuDetailLocationState).source

  return source === 'today' || source === 'detail' || source === 'map'
    ? { source }
    : {}
}
