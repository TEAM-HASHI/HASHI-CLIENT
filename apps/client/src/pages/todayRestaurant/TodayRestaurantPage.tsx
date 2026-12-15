import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import { showToast, toastQueue } from '@hashi/hds-ui'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { getRestaurantDetailPath } from '@/app/router/routePaths'
import { RestaurantDetailTemplate } from '@/features/restaurantDetail'
import { getRandomRestaurantRecommendation } from '@/features/restaurantDetail/api/getRandomRestaurantRecommendation'
import type { RestaurantSummary } from '@/features/restaurantDetail/api/getRestaurantSummary'
import { useRestaurantDetailActions } from '@/features/restaurantDetail/hooks/useRestaurantDetailActions'
import { useRestaurantDetailContent } from '@/features/restaurantDetail/hooks/useRestaurantDetailContent'
import {
  randomRestaurantRecommendationQueryOptions,
  restaurantSummaryQueryOptions,
} from '@/features/restaurantDetail/queries/restaurantDetailQueryOptions'
import { useRestaurantDetailReturnState } from '@/features/restaurantDetail/hooks/useRestaurantDetailReturnState'
import { NotFoundPage } from '@/pages/notFound'
import { checkIsNotFoundError } from '@/shared/api'
import { getErrorPresentation } from '@/shared/api/errorPresentation'
import { LoadingScreen } from '@/shared/components/loadingScreen'
import { goBackOr } from '@/shared/navigation/nativeNavigation'

const TODAY_RESTAURANT_MENU_PAGE_SIZE = 10

export const TodayRestaurantPage = () => {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStatus()
  const restoredState = useRestaurantDetailReturnState()
  const initialTab = restoredState.activeTab
  const [recommendedSummary, setRecommendedSummary] =
    useState<RestaurantSummary | null>(null)

  const randomRecommendationQuery = useQuery({
    ...randomRestaurantRecommendationQueryOptions(),
    enabled: !restoredState.restaurantId,
  })
  const restoredSummaryQuery = useQuery({
    ...restaurantSummaryQueryOptions(restoredState.restaurantId ?? 0),
    enabled: !!restoredState.restaurantId,
    refetchOnMount: isAuthenticated ? 'always' : true,
  })
  const initialSummaryQuery = restoredState.restaurantId
    ? restoredSummaryQuery
    : randomRecommendationQuery
  const summary = recommendedSummary ?? initialSummaryQuery.data
  const restaurantId = summary?.restaurantId ?? 0
  const hasRestaurantId = restaurantId > 0
  useQuery({
    ...restaurantSummaryQueryOptions(restaurantId),
    enabled:
      isAuthenticated &&
      hasRestaurantId &&
      (!!recommendedSummary || !restoredState.restaurantId),
    staleTime: 0,
    refetchOnMount: 'always',
  })
  const detailContent = useRestaurantDetailContent({
    enabled: hasRestaurantId,
    initialTab: initialTab ?? undefined,
    preserveInitialTabPages: restoredState.menuReturnScrollTop !== undefined,
    initialMenuPageCount: restoredState.menuReturnPageCount,
    menuPageSize: TODAY_RESTAURANT_MENU_PAGE_SIZE,
    restaurantId,
    summary,
  })
  const detailActions = useRestaurantDetailActions({
    menuDetailSource: 'today',
    restaurantId: String(restaurantId),
    activeTab: detailContent.activeTab,
    menuPageCount: detailContent.menuPageCount,
    onReviewUnavailable: detailContent.onOpenReviewUnavailableModal,
  })
  const recommendAgainMutation = useMutation({
    mutationFn: ({ excludeRestaurantId }: { excludeRestaurantId?: number }) =>
      getRandomRestaurantRecommendation(
        excludeRestaurantId === undefined ? undefined : { excludeRestaurantId },
      ),
    onError: (error) => {
      toastQueue.clear()
      showToast({ children: getErrorPresentation(error).message })
    },
    onSuccess: (nextSummary) => {
      setRecommendedSummary(nextSummary)
      detailContent.resetDetailState(
        detailContent.activeTab === 'photo' ? 'photo' : 'info',
      )
    },
  })
  const requestError = initialSummaryQuery.error ?? detailContent.error

  if (requestError) {
    if (checkIsNotFoundError(requestError)) {
      return <NotFoundPage />
    }

    throw requestError
  }

  if (
    initialSummaryQuery.isPending ||
    !summary ||
    detailContent.isLoading ||
    !detailContent.restaurant
  ) {
    return <LoadingScreen />
  }

  const { restaurant } = detailContent

  const handlePressBack = () => {
    goBackOr(navigate, ROUTES.home)
  }

  const handlePressRecommendAgain = () => {
    if (recommendAgainMutation.isPending) {
      return
    }

    recommendAgainMutation.mutate({
      excludeRestaurantId: restaurant.id ? Number(restaurant.id) : undefined,
    })
  }

  return (
    <RestaurantDetailTemplate
      content={{ ...detailContent, restaurant }}
      actions={detailActions}
      onPressBack={handlePressBack}
      onPressRecommendAgain={handlePressRecommendAgain}
      shareUrl={getRestaurantDetailPath(restaurant.id)}
      menuReturnScrollTop={restoredState.menuReturnScrollTop}
      shouldScrollToInitialTab={
        initialTab !== undefined && initialTab !== 'info'
      }
      title="오늘의 식당"
      variant="today"
    />
  )
}
