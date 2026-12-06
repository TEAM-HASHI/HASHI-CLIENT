import type { NavigateFunction } from 'react-router-dom'

import type { RestaurantDetailTab } from '@/features/restaurantDetail/types/restaurantDetail'

export type RestaurantMenuDetailSource = 'today' | 'detail' | 'map'

export interface RestaurantDetailLocationState {
  activeTab?: RestaurantDetailTab
  restaurantId?: number
  menuScrollY?: number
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

  const { activeTab, restaurantId, menuScrollY } =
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
    typeof menuScrollY === 'number' &&
    Number.isFinite(menuScrollY) &&
    menuScrollY >= 0
  ) {
    result.menuScrollY = menuScrollY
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

export const navigateBackOrReplace = (
  navigate: NavigateFunction,
  fallbackPath: string,
) => {
  const historyIndex =
    typeof window.history.state === 'object' && window.history.state !== null
      ? Number((window.history.state as { idx?: unknown }).idx)
      : 0

  if (historyIndex > 0) {
    navigate(-1)
    return
  }

  navigate(fallbackPath, { replace: true })
}
