import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { getRestaurantDetailPath } from '@/app/router/routePaths'
import { useKakaoOAuthStart } from '@/features/auth/hooks/useKakaoOAuthStart'
import { getPathFromLocation } from '@/features/auth/utils/authRedirect'
import { useMagazineBannersQuery } from '@/features/magazine/hooks/useMagazineBannersQuery'
import { useAuthStatus } from '@/shared/hooks'
import type { HomeBanner } from '@/pages/home/homeContent'

import { HOME_QUICK_LINKS } from '@/pages/home/constants/homeQuickLinks'
import { useHotSnsRestaurantsQuery } from '@/pages/home/queries/useHotSnsRestaurantsQuery'

const HOME_AUTH_GATE_SESSION_KEY = 'hashi:home-auth-gate-shown'

const getShouldOpenAuthGate = (isAuthenticated: boolean) => {
  if (isAuthenticated || typeof window === 'undefined') {
    return false
  }

  try {
    return window.sessionStorage.getItem(HOME_AUTH_GATE_SESSION_KEY) !== 'true'
  } catch {
    return true
  }
}

const markAuthGateShown = () => {
  if (typeof window === 'undefined') {
    return
  }

  try {
    window.sessionStorage.setItem(HOME_AUTH_GATE_SESSION_KEY, 'true')
  } catch {
    // Ignore storage failures and keep the current in-memory open state.
  }
}

export const useHomePage = ({ suppressAuthGate = false } = {}) => {
  const { isAuthenticated } = useAuthStatus()
  const { startKakaoOAuth } = useKakaoOAuthStart()
  const hotSnsRestaurantsQuery = useHotSnsRestaurantsQuery()
  const location = useLocation()
  const [isAuthGateOpen, setIsAuthGateOpen] = useState(
    () =>
      location.state?.skipAuthGate !== true &&
      getShouldOpenAuthGate(isAuthenticated),
  )
  const navigate = useNavigate()
  const magazineBannersQuery = useMagazineBannersQuery()

  const homeBanners = useMemo<HomeBanner[]>(() => {
    return (magazineBannersQuery.data?.banners ?? []).flatMap((banner) => {
      const { bannerImageUrl, magazineId, title } = banner

      if (magazineId === undefined || !bannerImageUrl) {
        return []
      }

      return {
        id: String(magazineId),
        imageUrl: bannerImageUrl,
        imageAlt: title || '맛집 큐레이션 배너',
      }
    })
  }, [magazineBannersQuery.data?.banners])

  const shouldShowAuthGate =
    !suppressAuthGate && !isAuthenticated && isAuthGateOpen

  useEffect(() => {
    if (shouldShowAuthGate) {
      markAuthGateShown()
    }
  }, [shouldShowAuthGate])

  const handleAnywhereReservationPress = () => {
    navigate(ROUTES.anywhereReservation)
  }

  return {
    authGate: {
      open: shouldShowAuthGate,
      onKakaoPress: () => startKakaoOAuth(getPathFromLocation(location)),
      onOpenChange: setIsAuthGateOpen,
    },
    getRestaurantDetailPath,
    handleAnywhereReservationPress,
    homeBanners,
    homeBannersState: {
      isError: magazineBannersQuery.isError,
      isLoading: magazineBannersQuery.isLoading,
      onRetry: magazineBannersQuery.refetch,
    },
    hotSnsRestaurants: hotSnsRestaurantsQuery.data ?? [],
    hotSnsRestaurantsQuery,
    quickLinks: HOME_QUICK_LINKS,
    searchPath: ROUTES.search,
  }
}
