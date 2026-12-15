import { useConsistentMenuEstimates } from '@/features/restaurantDetail/hooks/useConsistentMenuEstimates'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { scrollPageTo } from '@/shared/utils/pageScroll'

import { ROUTES } from '@/app/router/path'
import {
  getRestaurantDetailPath,
  getRestaurantMenuDetailPath,
  getRestaurantReservationNewPath,
} from '@/app/router/routePaths'
import { useKakaoOAuthStart } from '@/features/auth/hooks/useKakaoOAuthStart'
import { getPathFromLocation } from '@/features/auth/utils/authRedirect'
import type { RestaurantMenuListData } from '@/features/restaurantDetail/api/getRestaurantMenus'
import { useRestaurantPhotos } from '@/features/restaurantDetail/hooks/useRestaurantPhotos'
import { useRestaurantSaveSummary } from '@/features/restaurantDetail/hooks/useRestaurantSaveSummary'
import {
  restaurantMenuQueryOptions,
  restaurantMenusInfiniteQueryOptions,
  restaurantSummaryQueryOptions,
} from '@/features/restaurantDetail/queries/restaurantDetailQueryOptions'
import type { RestaurantDetailTab } from '@/features/restaurantDetail/types/restaurantDetail'
import {
  createRestaurantMenusViewModel,
  createRestaurantMenuViewModel,
} from '@/features/restaurantDetail/utils/createRestaurantDetailViewModel'
import { getRestaurantMenuDetailSourceState } from '@/features/restaurantDetail/utils/restaurantDetailRoutes'
import { checkIsNotFoundError } from '@/shared/api'
import { getReservationFormPrefill } from '@/features/reservation/reservationDraft'
import { getCollectionSaveState } from '@/features/collection/utils/collectionNavigation'
import { useAuthStatus, useInfiniteScrollTrigger } from '@/shared/hooks'
import {
  goBackOr,
  hasInAppBackEntry,
  useNativeBack,
} from '@/shared/navigation/nativeNavigation'

const MENU_DETAIL_OTHER_MENU_PAGE_SIZE = 10

const parsePositiveIntegerParam = (param: string | undefined) => {
  const parsedParam = Number(param)

  return Number.isSafeInteger(parsedParam) && parsedParam > 0
    ? parsedParam
    : null
}

export const useRestaurantMenuDetailPage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { menuId, restaurantId } = useParams()
  const { isAuthenticated } = useAuthStatus()
  const { startKakaoOAuth } = useKakaoOAuthStart()
  const [isAuthGateOpen, setIsAuthGateOpen] = useState(false)
  const parsedRestaurantId = parsePositiveIntegerParam(restaurantId)
  const parsedMenuId = parsePositiveIntegerParam(menuId)
  const hasValidParams = parsedRestaurantId !== null && parsedMenuId !== null
  const saves = useRestaurantSaveSummary(
    hasValidParams ? parsedRestaurantId : 0,
  )
  const photos = useRestaurantPhotos(
    hasValidParams ? parsedRestaurantId : 0,
    false,
  )
  const currentRestaurantId = String(parsedRestaurantId ?? '')
  const currentMenuId = String(parsedMenuId ?? '')
  const sourceState = getRestaurantMenuDetailSourceState(location.state)
  const locationPrefill = getReservationFormPrefill(location.state)
  const reservationPrefill =
    locationPrefill?.restaurantId === currentRestaurantId
      ? locationPrefill
      : undefined
  const prefillState = reservationPrefill ? { reservationPrefill } : {}
  const summaryQuery = useQuery({
    ...restaurantSummaryQueryOptions(parsedRestaurantId ?? 0),
    enabled: hasValidParams,
  })
  const menuQuery = useQuery({
    ...restaurantMenuQueryOptions(parsedRestaurantId ?? 0, parsedMenuId ?? 0),
    throwOnError: false,
    enabled: hasValidParams,
  })
  const menusQuery = useInfiniteQuery({
    ...restaurantMenusInfiniteQueryOptions(
      parsedRestaurantId ?? 0,
      MENU_DETAIL_OTHER_MENU_PAGE_SIZE,
      parsedMenuId ?? undefined,
    ),
    enabled: hasValidParams,
  })
  const canFetchNextOtherMenuPage =
    menusQuery.hasNextPage && !menusQuery.isFetching && !menusQuery.isError
  const { fetchNextPage: fetchNextOtherMenuPage } = menusQuery
  const handleIntersectOtherMenu = useCallback(() => {
    if (canFetchNextOtherMenuPage) {
      return fetchNextOtherMenuPage()
    }
  }, [canFetchNextOtherMenuPage, fetchNextOtherMenuPage])
  const otherMenuLoadMoreRef = useInfiniteScrollTrigger<HTMLDivElement>({
    enabled: canFetchNextOtherMenuPage,
    isLoading: menusQuery.isFetchingNextPage,
    onIntersect: handleIntersectOtherMenu,
  })
  const consistentEstimates = useConsistentMenuEstimates(
    parsedRestaurantId ?? 0,
  )
  const selectedMenu = createRestaurantMenuViewModel(
    menuQuery.data ? consistentEstimates([menuQuery.data])[0] : null,
  )
  const menus = useMemo(
    () =>
      menusQuery.data?.pages.flatMap((page: RestaurantMenuListData) =>
        createRestaurantMenusViewModel(consistentEstimates(page.menus)),
      ) ?? [],
    [menusQuery.data?.pages, consistentEstimates],
  )

  const otherMenuTotalCount = menuQuery.data?.otherMenuCount ?? menus.length
  const shareUrl = getRestaurantMenuDetailPath(
    currentRestaurantId,
    currentMenuId,
  )
  const requestError = summaryQuery.error
  const isNotFound = !hasValidParams || checkIsNotFoundError(requestError)
  const isLoading = summaryQuery.isPending
  const isMenuNotFound =
    checkIsNotFoundError(menuQuery.error) ||
    (!menuQuery.isPending && !menuQuery.isError && selectedMenu === null)
  const restaurant = summaryQuery.data
    ? {
        name: summaryQuery.data.name,
        reviewCount: summaryQuery.data.reviewCount ?? 0,
      }
    : null

  useEffect(() => {
    scrollPageTo({ top: 0 })
  }, [menuId])

  const getReturnPath = () => {
    return sourceState.source === 'today'
      ? ROUTES.todayRestaurant
      : getRestaurantDetailPath(currentRestaurantId)
  }

  const handlePressBack = () => {
    if (sourceState.source === 'map') {
      navigate(ROUTES.map, {
        replace: true,
        state: { mapRestaurantId: currentRestaurantId, activeTab: 'menu' },
      })
      return 'navigating' as const
    }
    if (sourceState.source) {
      return goBackOr(navigate, getReturnPath())
    }
    navigate(getReturnPath(), {
      replace: true,
      state: { activeTab: 'menu' },
    })
    return 'navigating' as const
  }
  useNativeBack(
    handlePressBack,
    sourceState.source === 'map' || !hasInAppBackEntry(),
    'page',
    true,
  )

  const handlePressLike = () => {
    if (!isAuthenticated) {
      setIsAuthGateOpen(true)
      return
    }

    navigate(
      { pathname: location.pathname, search: location.search },
      {
        replace: true,
        state: getCollectionSaveState(location.state, currentRestaurantId),
      },
    )
  }

  const handlePressReservation = () => {
    if (!isAuthenticated) {
      setIsAuthGateOpen(true)
      return
    }

    const reservationPath = getRestaurantReservationNewPath(currentRestaurantId)

    if (reservationPrefill) {
      navigate(reservationPath, { state: { reservationPrefill } })
      return
    }

    navigate(reservationPath)
  }

  const handlePressMenuItem = (nextMenuId: string) => {
    const nextPath = getRestaurantMenuDetailPath(
      currentRestaurantId,
      nextMenuId,
    )

    if (!sourceState.source) {
      navigate(nextPath, { replace: true })
      return
    }

    navigate(nextPath, {
      replace: true,
      state: { source: sourceState.source, ...prefillState },
    })
  }

  const handleTabChange = (tab: RestaurantDetailTab) => {
    if (tab === 'menu') {
      return
    }

    if (sourceState.source === 'map') {
      navigate(ROUTES.map, {
        replace: true,
        state: { mapRestaurantId: currentRestaurantId, activeTab: tab },
      })
      return
    }

    navigate(getReturnPath(), {
      state: {
        activeTab: tab,
        ...(sourceState.source === 'today' && {
          restaurantId: parsedRestaurantId,
        }),
        ...prefillState,
      },
    })
  }

  return {
    currentRestaurantId,
    currentMenuId,
    error: requestError,
    isAuthGateOpen,
    isLoading,
    isNotFound,
    isMenuNotFound,
    isMenuLoading: menuQuery.isPending,
    isMenuError: menuQuery.isError,
    isMenuRetrying: menuQuery.isFetching,
    onRetryMenu: () => menuQuery.refetch(),
    hasMoreOtherMenus: menusQuery.hasNextPage,
    isOtherMenusError: menusQuery.isError && !menusQuery.data,
    isOtherMenusLoading: menusQuery.isPending,
    isOtherMenusNextPageError: menusQuery.isFetchNextPageError,
    onRetryOtherMenus: () =>
      menusQuery.isFetchNextPageError
        ? menusQuery.fetchNextPage()
        : menusQuery.refetch(),
    saveCount: saves.saveCount,
    saved: saves.saved,
    otherMenus: menus,
    otherMenuLoadMoreRef,
    otherMenuTotalCount,
    photoCount: photos.enabled ? photos.counts?.all : undefined,
    restaurant,
    selectedMenu,
    shareUrl,
    onAuthGateOpenChange: setIsAuthGateOpen,
    onPressBack: handlePressBack,
    onPressKakao: () => startKakaoOAuth(getPathFromLocation(location)),
    onPressLike: handlePressLike,
    onPressMenuItem: handlePressMenuItem,
    onPressReservation: handlePressReservation,
    onTabChange: handleTabChange,
  }
}
