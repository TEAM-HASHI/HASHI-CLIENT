import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import {
  clearRestaurantMenuReturn,
  getRestaurantDetailTabState,
  getRestaurantMenuReturn,
} from '@/features/restaurantDetail/utils/restaurantDetailRoutes'

export const useRestaurantDetailReturnState = () => {
  const { state } = useLocation()
  const [initial] = useState(() => {
    const key: unknown = state?.menuReturnKey
    const menu = getRestaurantMenuReturn(key)
    return { key, menu, detail: getRestaurantDetailTabState(state) }
  })
  useEffect(() => {
    if (initial.menu) clearRestaurantMenuReturn(initial.key)
  }, [initial])

  return {
    ...initial.detail,
    ...initial.menu,
    activeTab: initial.menu ? ('menu' as const) : initial.detail.activeTab,
  }
}
