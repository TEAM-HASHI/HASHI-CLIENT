import { useState } from 'react'
import type { RestaurantMenuCurrency } from '@/features/restaurantDetail/types/restaurantDetail'
import {
  createMenuDetailSeoPage,
  createNotFoundSeoPage,
  PageSeo,
  parseSeoPrice,
} from '@/shared/seo'
import { BackIcon, ShareIcon } from '@hashi/hds-icons'
import { Button, Header, IconButton } from '@hashi/hds-ui'

import { AuthGateBottomSheet } from '@/features/auth/components/authGateBottomSheet'
import { RestaurantBottomBar } from '@/features/restaurantDetail/components/RestaurantBottomBar'
import { RestaurantDetailTabs } from '@/features/restaurantDetail/components/RestaurantDetailTabs'
import { RestaurantImage } from '@/features/restaurantDetail/components/RestaurantImage'
import {
  RESTAURANT_DETAIL_TAB_BAR_HEIGHT,
  RESTAURANT_HEADER_TITLE_ALIGNMENT,
} from '@/features/restaurantDetail/constants/restaurantDetailLayout'
import { NotFoundPage } from '@/pages/notFound'
import { RestaurantOtherMenuSection } from '@/pages/restaurantMenuDetail/components/RestaurantOtherMenuSection'
import { RestaurantSelectedMenuSection } from '@/pages/restaurantMenuDetail/components/RestaurantSelectedMenuSection'
import { useRestaurantMenuDetailPage } from '@/pages/restaurantMenuDetail/hooks/useRestaurantMenuDetailPage'
import { ListEmptyState } from '@/shared/components/listEmptyState'
import { LoadingScreen } from '@/shared/components/loadingScreen'
import { useShareLink } from '@/shared/components/shareIconButton'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

const MENU_DETAIL_TAB_TOP = 'calc(var(--app-mobile-fixed-header-height) + 2px)'

export const RestaurantMenuDetailPage = () => {
  const {
    error,
    currentRestaurantId,
    currentMenuId,
    isAuthGateOpen,
    isLoading,
    isNotFound,
    isMenuNotFound,
    isMenuLoading,
    isMenuError,
    isMenuRetrying,
    onRetryMenu,
    hasMoreOtherMenus,
    isOtherMenusError,
    isOtherMenusLoading,
    isOtherMenusNextPageError,
    onRetryOtherMenus,
    saveCount,
    saved,
    otherMenuLoadMoreRef,
    otherMenus,
    otherMenuTotalCount,
    photoCount,
    restaurant,
    selectedMenu,
    shareUrl,
    onAuthGateOpenChange,
    onPressBack,
    onPressKakao,
    onPressLike,
    onPressMenuItem,
    onPressReservation,
    onTabChange,
  } = useRestaurantMenuDetailPage()
  const handleShare = useShareLink(shareUrl)
  const [currency, setCurrency] = useState<RestaurantMenuCurrency>('JPY')
  const canDisplayWon =
    selectedMenu?.wonPrice !== undefined ||
    otherMenus.some((menu) => menu.wonPrice !== undefined)
  const displayCurrency = canDisplayWon ? currency : 'JPY'

  if (isNotFound) {
    return <NotFoundPage />
  }

  if (error) {
    throw error
  }

  if (isLoading || !restaurant) {
    return <LoadingScreen />
  }

  return (
    <>
      {isMenuNotFound ? (
        <PageSeo
          page={createNotFoundSeoPage(
            `/restaurants/${currentRestaurantId}/menus/${currentMenuId}`,
          )}
        />
      ) : selectedMenu && !isMenuLoading && !isMenuError ? (
        <PageSeo
          page={createMenuDetailSeoPage({
            restaurant: { id: currentRestaurantId, name: restaurant.name },
            menu: {
              id: selectedMenu.id,
              name: selectedMenu.name,
              description: selectedMenu.description,
              image: selectedMenu.imageUrl,
              currency: selectedMenu.priceCurrency,
              price: parseSeoPrice(selectedMenu.price),
            },
            otherMenus: otherMenus.slice(0, 10).map((menu) => ({
              id: menu.id,
              name: menu.name,
              description: menu.description,
              image: menu.imageUrl,
              currency: menu.priceCurrency,
              price: parseSeoPrice(menu.price),
            })),
          })}
        />
      ) : null}
      <div
        className="app-mobile-bottom-action-content min-h-dvh bg-white"
        data-testid="restaurant-menu-detail-page"
      >
        <PageFixedArea>
          <div
            className="app-mobile-fixed-top z-fixed bg-white"
            data-testid="restaurant-menu-detail-fixed-header"
          >
            <Header
              contentClassName={RESTAURANT_HEADER_TITLE_ALIGNMENT}
              leftAction={
                <IconButton
                  aria-label="뒤로가기"
                  onClick={onPressBack}
                  size="xs"
                >
                  <BackIcon className="size-6" />
                </IconButton>
              }
              rightAction={{
                type: 'icon',
                icon: <ShareIcon className="size-6" />,
                ariaLabel: '공유하기',
                onClick: handleShare,
              }}
              title={
                <span className="block truncate whitespace-nowrap">
                  {restaurant.name}
                </span>
              }
              variant="largeTitle"
            />
          </div>
        </PageFixedArea>

        <PageFixedArea>
          <div
            className="z-fixed fixed inset-x-0 mx-auto w-full max-w-[var(--app-mobile-max-width,100%)] bg-white"
            data-testid="restaurant-menu-detail-tab-fixed-container"
            data-page-scroll-top
            style={{ top: MENU_DETAIL_TAB_TOP }}
          >
            <RestaurantDetailTabs
              activeTab="menu"
              onTabChange={onTabChange}
              photoCount={photoCount}
              reviewCount={restaurant.reviewCount}
            />
          </div>
        </PageFixedArea>
        <div
          aria-hidden="true"
          data-testid="restaurant-menu-detail-fixed-spacer"
          style={{
            height: `calc(${MENU_DETAIL_TAB_TOP} + ${RESTAURANT_DETAIL_TAB_BAR_HEIGHT}px)`,
          }}
        />

        {isMenuLoading ? (
          <section aria-label="메뉴 상세" className="px-5 py-8" role="status">
            메뉴 정보를 불러오는 중이에요.
          </section>
        ) : isMenuNotFound ? (
          <section aria-label="메뉴 상세" className="px-5" role="alert">
            <ListEmptyState description="메뉴를 찾을 수 없어요." />
          </section>
        ) : isMenuError ? (
          <section
            aria-label="메뉴 상세"
            className="flex flex-col items-center gap-4 px-5 py-8"
            role="alert"
          >
            <p>메뉴 정보를 불러오지 못했어요.</p>
            <Button onClick={onRetryMenu} disabled={isMenuRetrying} size="sm">
              다시 시도
            </Button>
          </section>
        ) : selectedMenu ? (
          <>
            <RestaurantImage
              className="h-[234px] w-full object-cover"
              markSize="lg"
              src={selectedMenu.imageUrl}
            />

            <RestaurantSelectedMenuSection
              menu={selectedMenu}
              currency={displayCurrency}
              onCurrencyChange={setCurrency}
              canDisplayWon={canDisplayWon}
            />

            <RestaurantOtherMenuSection
              currency={displayCurrency}
              hasMoreMenus={hasMoreOtherMenus}
              isError={isOtherMenusError}
              isLoading={isOtherMenusLoading}
              isNextPageError={isOtherMenusNextPageError}
              onRetry={onRetryOtherMenus}
              loadMoreRef={otherMenuLoadMoreRef}
              menus={otherMenus}
              onPressMenuItem={onPressMenuItem}
              totalCount={otherMenuTotalCount}
            />
          </>
        ) : null}

        <RestaurantBottomBar
          likeCount={
            saveCount === undefined ? '' : saveCount.toLocaleString('ko-KR')
          }
          saved={saved}
          onPressLike={onPressLike}
          onPressReservation={onPressReservation}
          variant="detail"
        />
        <AuthGateBottomSheet
          onKakaoPress={onPressKakao}
          onOpenChange={onAuthGateOpenChange}
          open={isAuthGateOpen}
        />
      </div>
    </>
  )
}
