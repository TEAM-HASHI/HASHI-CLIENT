import {
  BackIcon,
  ClockSmallIcon,
  CopyIcon,
  LocationIcon,
  MoneySmallIcon,
  ShareIcon,
  StarFillIcon,
} from '@hashi/hds-icons'
import { Header, IconButton, showToast, toastQueue } from '@hashi/hds-ui'
import { useCallback, useEffect, useRef } from 'react'

import { AuthGateBottomSheet } from '@/features/auth/components/authGateBottomSheet'
import { RestaurantBottomBar } from '@/features/restaurantDetail/components/RestaurantBottomBar'
import { RestaurantDetailHero } from '@/features/restaurantDetail/components/RestaurantDetailHero'
import { RestaurantDetailBody } from '@/features/restaurantDetail/components/RestaurantDetailBody'
import { ReviewUnavailableModal } from '@/features/restaurantDetail/components/ReviewUnavailableModal'
import { RESTAURANT_HEADER_TITLE_ALIGNMENT } from '@/features/restaurantDetail/constants/restaurantDetailLayout'
import { useRestaurantDetailLayout } from '@/features/restaurantDetail/hooks/useRestaurantDetailLayout'
import type { useRestaurantDetailContent } from '@/features/restaurantDetail/hooks/useRestaurantDetailContent'
import type { useRestaurantDetailActions } from '@/features/restaurantDetail/hooks/useRestaurantDetailActions'
import { useRestaurantPhotos } from '@/features/restaurantDetail/hooks/useRestaurantPhotos'
import { useRestaurantSaveSummary } from '@/features/restaurantDetail/hooks/useRestaurantSaveSummary'
import type {
  RestaurantDetail,
  RestaurantDetailTab,
  RestaurantDetailVariant,
} from '@/features/restaurantDetail/types/restaurantDetail'
import { useShareLink } from '@/shared/components/shareIconButton'
import { cn, copyTextToClipboard } from '@/shared/utils'
import { getPageScrollY, scrollPageTo } from '@/shared/utils/pageScroll'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

interface RestaurantDetailTemplateProps {
  content: ReturnType<typeof useRestaurantDetailContent> & {
    restaurant: RestaurantDetail
  }
  actions: ReturnType<typeof useRestaurantDetailActions>
  shareUrl?: string
  shouldScrollToInitialTab?: boolean
  menuReturnScrollTop?: number
  title: string
  variant: RestaurantDetailVariant
  onPressBack: () => void
  onPressRecommendAgain?: () => void
}

export const RestaurantDetailTemplate = ({
  content,
  actions,
  shareUrl,
  shouldScrollToInitialTab = false,
  menuReturnScrollTop,
  title,
  variant,
  onPressBack,
  onPressRecommendAgain,
}: RestaurantDetailTemplateProps) => {
  const {
    activeTab,
    isReviewUnavailableModalOpen,
    restaurant,
    onTabChange,
    onCloseReviewUnavailableModal,
  } = content
  const {
    onPressLike,
    onPressMenuItem,
    onPressReservation,
    onPressWriteReview,
  } = actions
  const {
    getHeaderHeight,
    headerRef,
    headerHeight,
    isTabBarFixed,
    markerRef,
    tabBarRef,
    tabBarHeight,
  } = useRestaurantDetailLayout()
  const hasScrolledToInitialTabRef = useRef(false)
  const handleShare = useShareLink(shareUrl)
  const saves = useRestaurantSaveSummary(Number(restaurant.id))
  const photos = useRestaurantPhotos(
    Number(restaurant.id),
    activeTab === 'photo',
  )

  const scrollToTabBarTop = useCallback(() => {
    const marker = markerRef.current

    if (!marker) {
      return
    }

    const nextScrollTop =
      marker.getBoundingClientRect().top + getPageScrollY() - getHeaderHeight()

    scrollPageTo({ top: nextScrollTop, behavior: 'smooth' })
  }, [getHeaderHeight, markerRef])

  const handleTabChange = (tab: RestaurantDetailTab) => {
    hasScrolledToInitialTabRef.current = true
    onTabChange(tab)

    if (tab === 'info') {
      scrollPageTo({ top: 0, behavior: 'smooth' })
      return
    }

    requestAnimationFrame(scrollToTabBarTop)
  }

  useEffect(() => {
    if (menuReturnScrollTop !== undefined && activeTab === 'menu') {
      if (
        hasScrolledToInitialTabRef.current ||
        content.isMenuListLoading ||
        content.isRestoringMenuPages
      )
        return
      const frame = requestAnimationFrame(() => {
        hasScrolledToInitialTabRef.current = true
        scrollPageTo({ top: menuReturnScrollTop, behavior: 'instant' })
      })
      return () => cancelAnimationFrame(frame)
    }
    if (
      hasScrolledToInitialTabRef.current ||
      !shouldScrollToInitialTab ||
      activeTab === 'info' ||
      (activeTab === 'menu' && content.isMenuListLoading)
    ) {
      return
    }

    const frame = requestAnimationFrame(() => {
      hasScrolledToInitialTabRef.current = true
      scrollToTabBarTop()
    })
    return () => cancelAnimationFrame(frame)
  }, [
    activeTab,
    content.isMenuListLoading,
    content.isRestoringMenuPages,
    menuReturnScrollTop,
    scrollToTabBarTop,
    shouldScrollToInitialTab,
  ])

  const handlePressCopyRestaurantName = async () => {
    const isCopied = await copyTextToClipboard(restaurant.name)

    if (!isCopied) {
      return
    }

    toastQueue.clear()
    showToast({
      icon: <CopyIcon className="size-6 text-white" />,
      children: '식당명이 복사되었어요',
    })
  }

  const showsRestaurantName = activeTab !== 'info'
  const headerTitle = showsRestaurantName ? restaurant.name : title

  return (
    <main className="app-mobile-bottom-action-content min-h-dvh bg-white">
      {menuReturnScrollTop !== undefined &&
        activeTab === 'menu' &&
        (content.isMenuListLoading || content.isRestoringMenuPages) && (
          <span hidden data-back-preview-loading />
        )}
      <h1 className="sr-only">{title}</h1>
      <PageFixedArea>
        <div
          className="app-mobile-fixed-top z-fixed"
          data-testid="restaurant-detail-fixed-header"
          ref={headerRef}
        >
          <Header
            variant={showsRestaurantName ? 'largeTitle' : 'center'}
            className="ios-large-text:h-auto ios-large-text:min-h-[var(--app-mobile-fixed-header-height)] h-[var(--app-mobile-fixed-header-height)]"
            contentClassName={cn(
              'ios-large-text:static ios-large-text:py-4 ios-large-text:[&>div]:overflow-visible ios-large-text:[&>div]:whitespace-normal ios-large-text:[&>div]:wrap-anywhere',
              showsRestaurantName
                ? cn(
                    RESTAURANT_HEADER_TITLE_ALIGNMENT,
                    'ios-large-text:mr-16 ios-large-text:ml-[57px] ios-large-text:translate-y-0',
                  )
                : 'ios-large-text:mx-[45px]',
            )}
            leftAction={
              <IconButton aria-label="뒤로가기" onClick={onPressBack} size="xs">
                <BackIcon className="size-6" />
              </IconButton>
            }
            rightAction={{
              type: 'icon',
              icon: <ShareIcon className="size-6" />,
              ariaLabel: '공유하기',
              onClick: handleShare,
            }}
            title={headerTitle}
          />
        </div>
      </PageFixedArea>
      <div aria-hidden="true" style={{ height: headerHeight }} />

      <RestaurantDetailHero imageUrls={restaurant.heroImages} />

      <section className="px-5 py-6">
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <h2 className="typo-header-2 text-primary-200 line-clamp-2 break-keep">
              {restaurant.name}
            </h2>
            <p className="typo-body-3 text-primary-200 mt-1">
              {restaurant.localName}
            </p>
          </div>
          <IconButton
            aria-label="식당명 복사"
            className="text-warm-gray-300 mt-1"
            onClick={handlePressCopyRestaurantName}
            size="xs"
          >
            <CopyIcon className="size-6" />
          </IconButton>
        </div>

        <div className="mt-2 flex items-center gap-0.5">
          <StarFillIcon
            aria-hidden="true"
            className="text-primary-400 size-[18px] shrink-0"
          />
          <span className="typo-body-4 text-primary-200">
            {restaurant.rating.toFixed(1)}
          </span>
        </div>
        <p className="typo-body-7 text-cool-gray-600 mt-1 break-keep">
          {restaurant.summary}
        </p>

        <dl className="typo-body-7 text-primary-200 mt-5 flex flex-col gap-1.5">
          <div className="flex items-start gap-2">
            <dt className="sr-only">주소</dt>
            <LocationIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <dd>{restaurant.address}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">영업시간</dt>
            <ClockSmallIcon aria-hidden="true" className="size-4 shrink-0" />
            <dd>{restaurant.businessHoursSummary}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">예약금</dt>
            <MoneySmallIcon aria-hidden="true" className="size-4 shrink-0" />
            <dd>예약금 {restaurant.deposit}</dd>
          </div>
        </dl>
      </section>

      <RestaurantDetailBody
        content={{ ...content, onTabChange: handleTabChange }}
        menuEmptyDescription={
          variant === 'today'
            ? '메뉴 리스트를 준비중이에요.'
            : '아직 등록된 메뉴가 없어요.'
        }
        photos={photos}
        onPressMenuItem={onPressMenuItem}
        onPressWriteReview={onPressWriteReview}
        onResetPhotoScroll={scrollToTabBarTop}
        tabBarPosition={isTabBarFixed ? 'fixed' : 'relative'}
        headerHeight={headerHeight}
        tabBarHeight={tabBarHeight}
        tabBarRef={tabBarRef}
        markerRef={markerRef}
      />

      <ReviewUnavailableModal
        onClose={onCloseReviewUnavailableModal}
        open={isReviewUnavailableModalOpen}
      />
      <RestaurantBottomBar
        likeCount={
          saves.saveCount === undefined
            ? ''
            : saves.saveCount.toLocaleString('ko-KR')
        }
        saved={saves.saved}
        onPressLike={onPressLike}
        onPressRecommendAgain={onPressRecommendAgain}
        onPressReservation={onPressReservation}
        variant={variant}
      />
      <AuthGateBottomSheet
        onKakaoPress={actions.onPressKakao}
        onOpenChange={actions.onAuthGateOpenChange}
        open={actions.isAuthGateOpen}
      />
    </main>
  )
}
