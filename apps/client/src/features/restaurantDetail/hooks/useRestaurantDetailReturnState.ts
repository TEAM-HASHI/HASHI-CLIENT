import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import {
  clearRestaurantMenuReturn,
  getRestaurantDetailTabState,
  getRestaurantMenuReturn,
  getReviewReturnRestaurantId,
} from '@/features/restaurantDetail/utils/restaurantDetailRoutes'

export const useRestaurantDetailReturnState = () => {
  const location = useLocation()
  const { state } = location
  const [initial] = useState(() => {
    const key: unknown = state?.menuReturnKey
    const menu = getRestaurantMenuReturn(key)
    const detail = getRestaurantDetailTabState(state)
    const reviewRestaurantId = getReviewReturnRestaurantId(location)
    if (reviewRestaurantId && !detail.activeTab) {
      detail.activeTab = 'review'
      detail.restaurantId = reviewRestaurantId
    }
    return { key, menu, detail }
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
