import { createMenuDetailSeoPage, PageSeo, parseSeoPrice } from '@/shared/seo'
import { BackIcon, ShareIcon } from '@hashi/hds-icons'
import { Header, IconButton } from '@hashi/hds-ui'

import { AuthGateBottomSheet } from '@/features/auth/components/authGateBottomSheet'
import { RestaurantBottomBar } from '@/features/restaurantDetail/components/RestaurantBottomBar'
import { RestaurantDetailTabs } from '@/features/restaurantDetail/components/RestaurantDetailTabs'
import { RestaurantImage } from '@/features/restaurantDetail/components/RestaurantImage'
import {
  RESTAURANT_DETAIL_TAB_BAR_HEIGHT,
  RESTAURANT_MENU_DETAIL_HEADER_HEIGHT,
} from '@/features/restaurantDetail/constants/restaurantDetailLayout'
import { NotFoundPage } from '@/pages/notFound'
import { RestaurantOtherMenuSection } from '@/pages/restaurantMenuDetail/components/RestaurantOtherMenuSection'
import { RestaurantSelectedMenuSection } from '@/pages/restaurantMenuDetail/components/RestaurantSelectedMenuSection'
import { useRestaurantMenuDetailPage } from '@/pages/restaurantMenuDetail/hooks/useRestaurantMenuDetailPage'
import { LoadingScreen } from '@/shared/components/loadingScreen'
import { useShareLink } from '@/shared/components/shareIconButton'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

export const RestaurantMenuDetailPage = () => {
  const {
    error,
    currentRestaurantId,
    isAuthGateOpen,
    isLoading,
    isNotFound,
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

  if (isNotFound) {
    return <NotFoundPage />
  }

  if (error) {
    throw error
  }

  if (isLoading || !restaurant || !selectedMenu) {
    return <LoadingScreen />
  }

  return (
    <>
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
      <div
        className="app-mobile-bottom-action-compact-content min-h-dvh bg-white"
        data-testid="restaurant-menu-detail-page"
      >
        <PageFixedArea>
          <div
            className="z-fixed fixed inset-x-0 top-0 mx-auto w-full max-w-[var(--app-mobile-max-width,100%)] bg-white"
            data-testid="restaurant-menu-detail-fixed-header"
          >
            <Header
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
            style={{ top: RESTAURANT_MENU_DETAIL_HEADER_HEIGHT }}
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
            height:
              RESTAURANT_MENU_DETAIL_HEADER_HEIGHT +
              RESTAURANT_DETAIL_TAB_BAR_HEIGHT,
          }}
        />

        <RestaurantImage
          className="h-[234px] w-full object-cover"
          markSize="lg"
          src={selectedMenu.imageUrl}
        />

        <RestaurantSelectedMenuSection menu={selectedMenu} />

        <RestaurantOtherMenuSection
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
