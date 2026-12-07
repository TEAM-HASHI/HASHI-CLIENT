import type { RestaurantDetailTab } from '@/features/restaurantDetail/types/restaurantDetail'

export type RestaurantMenuDetailSource = 'today' | 'detail' | 'map'

export interface RestaurantDetailLocationState {
  activeTab?: RestaurantDetailTab
  restaurantId?: number
}

type MenuReturnSnapshot = {
  menuReturnScrollTop: number
  menuReturnPageCount?: number
}
const menuReturns = new Map<string, MenuReturnSnapshot>()
const MAX_MENU_RETURNS = 16

export const saveRestaurantMenuReturn = (snapshot: MenuReturnSnapshot) => {
  const key = globalThis.crypto?.randomUUID?.() ?? String(Math.random())
  menuReturns.set(key, snapshot)
  const oldest = menuReturns.keys().next().value
  if (menuReturns.size > MAX_MENU_RETURNS && oldest) menuReturns.delete(oldest)
  return key
}

export const getRestaurantMenuReturn = (key: unknown) =>
  typeof key === 'string' ? menuReturns.get(key) : undefined

export const clearRestaurantMenuReturn = (key: unknown) => {
  if (typeof key === 'string') menuReturns.delete(key)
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

  const { activeTab, restaurantId } = state as RestaurantDetailLocationState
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
