import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { useKakaoOAuthStart } from '@/features/auth/hooks/useKakaoOAuthStart'
import { useRestaurantReviewWriteNavigation } from '@/features/restaurantDetail/hooks/useRestaurantReviewWriteNavigation'
import { getPathFromLocation } from '@/features/auth/utils/authRedirect'
import {
  getRestaurantMenuDetailPath,
  getRestaurantReservationNewPath,
} from '@/app/router/routePaths'
import {
  saveRestaurantMenuReturn,
  type RestaurantMenuDetailSource,
} from '@/features/restaurantDetail/utils/restaurantDetailRoutes'
import type { RestaurantDetailTab } from '@/features/restaurantDetail/types/restaurantDetail'
import { useAuthStatus } from '@/shared/hooks'
import { getReservationFormPrefill } from '@/features/reservation/reservationDraft'
import { getCollectionSaveState } from '@/features/collection/utils/collectionNavigation'
import { getPageScrollY } from '@/shared/utils/pageScroll'

interface UseRestaurantDetailActionsParams {
  menuDetailSource: RestaurantMenuDetailSource
  restaurantId: string
  activeTab: RestaurantDetailTab
  menuPageCount?: number
  onReviewUnavailable: () => void
  onAuthRequired?: () => void
  onSave?: () => void
}

export const useRestaurantDetailActions = ({
  menuDetailSource,
  restaurantId,
  activeTab,
  menuPageCount,
  onReviewUnavailable,
  onAuthRequired,
  onSave,
}: UseRestaurantDetailActionsParams) => {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated } = useAuthStatus()
  const { startKakaoOAuth } = useKakaoOAuthStart()
  const [isAuthGateOpen, setIsAuthGateOpen] = useState(false)
  const locationPrefill = getReservationFormPrefill(location.state)
  const reservationPrefill =
    locationPrefill?.restaurantId === restaurantId ? locationPrefill : undefined
  const requireAuth = onAuthRequired ?? (() => setIsAuthGateOpen(true))
  const preserveMapDetail = () => {
    if (menuDetailSource === 'map')
      navigate(getPathFromLocation(location), {
        replace: true,
        state: { ...location.state, restoreMapDetail: true },
      })
  }
  const { onPressWriteReview } = useRestaurantReviewWriteNavigation({
    isAuthenticated,
    onAuthRequired: requireAuth,
    onReviewUnavailable,
    restaurantId: Number(restaurantId),
    onBeforeNavigate: preserveMapDetail,
  })

  const handlePressLike = () => {
    if (!isAuthenticated) {
      requireAuth()
      return
    }

    if (onSave) {
      onSave()
      return
    }

    navigate(
      { pathname: location.pathname, search: location.search },
      {
        replace: true,
        state: getCollectionSaveState(
          { ...location.state, restaurantId: Number(restaurantId), activeTab },
          restaurantId,
        ),
      },
    )
  }

  const handlePressReservation = () => {
    if (!isAuthenticated) {
      requireAuth()
      return
    }

    preserveMapDetail()

    if (reservationPrefill) {
      navigate(getRestaurantReservationNewPath(restaurantId), {
        state: { reservationPrefill },
      })
      return
    }

    navigate(getRestaurantReservationNewPath(restaurantId))
  }

  const handlePressMenuItem = (menuId: string) => {
    if (menuDetailSource !== 'map' && activeTab === 'menu') {
      navigate(getPathFromLocation(location), {
        replace: true,
        state: {
          ...location.state,
          ...(menuDetailSource === 'today' && {
            restaurantId: Number(restaurantId),
          }),
          menuReturnKey: saveRestaurantMenuReturn({
            menuReturnScrollTop: Math.max(0, getPageScrollY()),
            menuReturnPageCount: menuPageCount,
          }),
        },
      })
    }
    navigate(getRestaurantMenuDetailPath(restaurantId, menuId), {
      state: {
        source: menuDetailSource,
        ...(reservationPrefill ? { reservationPrefill } : {}),
      },
    })
  }

  const handlePressKakao = () => {
    startKakaoOAuth(getPathFromLocation(location))
  }

  return {
    isAuthGateOpen,
    onAuthGateOpenChange: setIsAuthGateOpen,
    onPressKakao: handlePressKakao,
    onPressLike: handlePressLike,
    onPressMenuItem: handlePressMenuItem,
    onPressReservation: handlePressReservation,
    onPressWriteReview,
  }
}
