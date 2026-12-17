import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import {
  createRestaurantDetailSeoPage,
  PageSeo,
  parseSeoPrice,
} from '@/shared/seo'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'
import { removeRecentRestaurants } from '@/features/recentRestaurants/recentRestaurants'
import { useNavigate, useParams } from 'react-router-dom'

import { BottomNavigationLayout } from '@/app/layout/BottomNavigationLayout'
import { ROUTES } from '@/app/router/path'
import { getRestaurantDetailPath } from '@/app/router/routePaths'
import { RestaurantDetailTemplate } from '@/features/restaurantDetail'
import { useRestaurantDetailActions } from '@/features/restaurantDetail/hooks/useRestaurantDetailActions'
import { useRestaurantDetailContent } from '@/features/restaurantDetail/hooks/useRestaurantDetailContent'
import { restaurantSummaryQueryOptions } from '@/features/restaurantDetail/queries/restaurantDetailQueryOptions'
import { useRestaurantDetailReturnState } from '@/features/restaurantDetail/hooks/useRestaurantDetailReturnState'
import { goBackOr } from '@/shared/navigation/nativeNavigation'
import { LoadingScreen } from '@/shared/components/loadingScreen'
import { NotFoundPage } from '@/pages/notFound'
import { checkIsNotFoundError } from '@/shared/api'

const RESTAURANT_DETAIL_MENU_PAGE_SIZE = 10

const parseRestaurantId = (restaurantId: string | undefined) => {
  const parsedRestaurantId = Number(restaurantId)

  return Number.isSafeInteger(parsedRestaurantId) && parsedRestaurantId > 0
    ? parsedRestaurantId
    : null
}

interface RestaurantDetailContentProps {
  restaurantId: number
}

const RestaurantDetailContent = ({
  restaurantId,
}: RestaurantDetailContentProps) => {
  const navigate = useNavigate()
  const {
    activeTab: initialTab,
    menuReturnScrollTop,
    menuReturnPageCount,
  } = useRestaurantDetailReturnState()

  const { isAuthenticated } = useAuthStatus()
  const summaryQuery = useQuery({
    ...restaurantSummaryQueryOptions(restaurantId),
    refetchOnMount: isAuthenticated ? 'always' : true,
  })
  useEffect(() => {
    if (!isAuthenticated && checkIsNotFoundError(summaryQuery.error))
      removeRecentRestaurants([restaurantId])
  }, [isAuthenticated, restaurantId, summaryQuery.error])
  const detailContent = useRestaurantDetailContent({
    initialTab: initialTab ?? undefined,
    preserveInitialTabPages: menuReturnScrollTop !== undefined,
    initialMenuPageCount: menuReturnPageCount,
    menuPageSize: RESTAURANT_DETAIL_MENU_PAGE_SIZE,
    restaurantId,
    summary: summaryQuery.data,
  })
  const detailActions = useRestaurantDetailActions({
    menuDetailSource: 'detail',
    restaurantId: String(restaurantId),
    activeTab: detailContent.activeTab,
    menuPageCount: detailContent.menuPageCount,
    onReviewUnavailable: detailContent.onOpenReviewUnavailableModal,
  })

  const requestError = summaryQuery.error ?? detailContent.error

  if (requestError) {
    if (checkIsNotFoundError(requestError))
      return (
        <BottomNavigationLayout>
          <NotFoundPage />
        </BottomNavigationLayout>
      )
    throw requestError
  }

  if (detailContent.isLoading || !detailContent.restaurant) {
    return <LoadingScreen />
  }

  const { restaurant } = detailContent

  const handlePressBack = () => {
    goBackOr(navigate, ROUTES.home)
  }

  return (
    <>
      <PageSeo
        page={createRestaurantDetailSeoPage({
          id: restaurant.id,
          name: restaurant.name,
          address: restaurant.address,
          businessHours: restaurant.businessHours.map(({ day, hours }) => ({
            label: day,
            value: hours,
          })),
          cuisine: summaryQuery.data?.foodCategory ?? '',
          description: restaurant.detailDescription || restaurant.summary,
          images: restaurant.heroImages.filter(
            (image): image is string =>
              typeof image === 'string' && image.length > 0,
          ),
          menus: detailContent.seoMenus.map((menu) => ({
            id: menu.id,
            name: menu.name,
            description: menu.description,
            image: menu.imageUrl,
            currency: menu.priceCurrency,
            price: parseSeoPrice(menu.price),
          })),
          priceRange:
            restaurant.priceRange === '가격 정보 없음'
              ? undefined
              : restaurant.priceRange,
          rating: summaryQuery.data?.rating ?? 0,
          reviewCount: summaryQuery.data?.reviewCount ?? 0,
        })}
      />
      <RestaurantDetailTemplate
        content={{ ...detailContent, restaurant }}
        actions={detailActions}
        onPressBack={handlePressBack}
        shareUrl={getRestaurantDetailPath(restaurant.id)}
        menuReturnScrollTop={menuReturnScrollTop}
        shouldScrollToInitialTab={
          initialTab !== undefined && initialTab !== 'info'
        }
        title="식당 상세 정보"
        variant="detail"
      />
    </>
  )
}

export const RestaurantDetailPage = () => {
  const { restaurantId } = useParams()
  const parsedRestaurantId = useMemo(
    () => parseRestaurantId(restaurantId),
    [restaurantId],
  )

  if (parsedRestaurantId === null) {
    return (
      <BottomNavigationLayout>
        <NotFoundPage />
      </BottomNavigationLayout>
    )
  }

  return (
    <RestaurantDetailContent
      key={parsedRestaurantId}
      restaurantId={parsedRestaurantId}
    />
  )
}
