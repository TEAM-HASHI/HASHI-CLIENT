import { showToast } from '@hashi/hds-ui'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type Ref,
} from 'react'

import { RestaurantDetailTabs } from '@/features/restaurantDetail/components/RestaurantDetailTabs'
import { RESTAURANT_DETAIL_TABS } from '@/features/restaurantDetail/constants/restaurantDetailTabs'
import {
  RESTAURANT_DETAIL_HEADER_HEIGHT,
  RESTAURANT_DETAIL_TAB_BAR_HEIGHT,
} from '@/features/restaurantDetail/constants/restaurantDetailLayout'
import { RestaurantInfoSection } from '@/features/restaurantDetail/components/RestaurantInfoSection'
import { RestaurantMenuListSection } from '@/features/restaurantDetail/components/RestaurantMenuListSection'
import { RestaurantPhotoSection } from '@/features/restaurantDetail/components/RestaurantPhotoSection'
import { RestaurantReviewSection } from '@/features/restaurantDetail/components/RestaurantReviewSection'
import { ReviewImageViewer } from '@/features/restaurantDetail/components/ReviewImageViewer'
import { restaurantDetailQueryKeys } from '@/features/restaurantDetail/queries/restaurantDetailQueryKeys'
import { restaurantPhotoQueryKeys } from '@/features/restaurantDetail/queries/restaurantPhotoQueryOptions'
import { restaurantReviewPhotosQueryOptions } from '@/features/restaurantDetail/queries/restaurantDetailQueryOptions'
import type { ReviewPhotoTarget } from '@/features/restaurantDetail/types/restaurantPhoto'
import { checkIsNotFoundError } from '@/shared/api/apiError'
import {
  getAuthSessionVersion,
  subscribeAuthSession,
} from '@/shared/auth/authSession'
import type { useRestaurantDetailContent } from '@/features/restaurantDetail/hooks/useRestaurantDetailContent'
import type { useRestaurantPhotos } from '@/features/restaurantDetail/hooks/useRestaurantPhotos'
import type { RestaurantDetail } from '@/features/restaurantDetail/types/restaurantDetail'
import { cn } from '@/shared/utils'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

type TabContent = Pick<
  ReturnType<typeof useRestaurantDetailContent>,
  | 'activeTab'
  | 'hasMoreMenus'
  | 'hasMoreReviews'
  | 'isMenuListError'
  | 'isMenuListLoading'
  | 'isMenuNextPageError'
  | 'isReviewNextPageError'
  | 'isReviewListError'
  | 'isReviewListLoading'
  | 'menuLoadMoreRef'
  | 'reviewLoadMoreRef'
  | 'selectedReviewSort'
  | 'onRetryMenuList'
  | 'onRetryReviewList'
  | 'onSelectReviewSort'
  | 'onTabChange'
> & { restaurant: RestaurantDetail }

interface RestaurantDetailBodyProps {
  content: TabContent
  photos: ReturnType<typeof useRestaurantPhotos>
  onPressMenuItem: (id: string) => void
  onBeforeReviewLogin?: () => void
  onPressWriteReview: () => void
  onResetPhotoScroll: () => void
  isInfoLoading?: boolean
  menuEmptyDescription?: string
  tabBarPosition: 'relative' | 'fixed' | 'sticky'
  headerHeight?: number
  tabBarHeight?: number
  tabBarRef?: Ref<HTMLDivElement>
  markerRef?: Ref<HTMLDivElement>
  panelRef?: Ref<HTMLDivElement>
}

export const RestaurantDetailBody = ({
  content,
  photos,
  onPressMenuItem,
  onBeforeReviewLogin,
  onPressWriteReview,
  onResetPhotoScroll,
  isInfoLoading = false,
  menuEmptyDescription,
  tabBarPosition,
  headerHeight = RESTAURANT_DETAIL_HEADER_HEIGHT,
  tabBarHeight = RESTAURANT_DETAIL_TAB_BAR_HEIGHT,
  tabBarRef,
  markerRef,
  panelRef,
}: RestaurantDetailBodyProps) => {
  const client = useQueryClient()
  const { restaurant, activeTab } = content
  const sessionVersion = useSyncExternalStore(
    subscribeAuthSession,
    getAuthSessionVersion,
    getAuthSessionVersion,
  )
  const [selection, setSelection] = useState<{
    restaurantId: string
    tab: typeof activeTab
    sessionVersion: number
    target: ReviewPhotoTarget
  }>()
  const target =
    selection?.restaurantId === restaurant.id &&
    selection.tab === activeTab &&
    selection.sessionVersion === sessionVersion
      ? selection.target
      : undefined
  const reviewPhotos = useQuery(
    restaurantReviewPhotosQueryOptions(
      Number(restaurant.id),
      target,
      sessionVersion,
    ),
  )
  const isPhotoUnavailable =
    !!target && reviewPhotos.isError && checkIsNotFoundError(reviewPhotos.error)
  useEffect(() => {
    if (!isPhotoUnavailable) return
    showToast({ children: '더 이상 볼 수 없는 사진이에요.' })
    void client.invalidateQueries({
      queryKey: restaurantPhotoQueryKeys.restaurant(Number(restaurant.id)),
    })
    void client.invalidateQueries({
      queryKey: restaurantDetailQueryKeys.reviewLists(
        Number(restaurant.id),
        sessionVersion,
      ),
    })
  }, [
    client,
    isPhotoUnavailable,
    restaurant.id,
    reviewPhotos.errorUpdatedAt,
    sessionVersion,
  ])

  const openReviewPhoto = (nextTarget?: ReviewPhotoTarget) => {
    if (!nextTarget) {
      setSelection(undefined)
      return
    }
    if (
      target?.reviewId === nextTarget.reviewId &&
      target.reviewImageId === nextTarget.reviewImageId
    ) {
      if (reviewPhotos.isError) void reviewPhotos.refetch()
      return
    }
    setSelection({
      restaurantId: restaurant.id,
      tab: activeTab,
      sessionVersion,
      target: nextTarget,
    })
  }

  const contentOffset = headerHeight + tabBarHeight
  const menuEmptyHeight = `max(220px, calc(100dvh - ${contentOffset}px - var(--app-mobile-bottom-action-compact-height, 82px) - var(--safe-area-bottom, 0px)))`
  const sectionStyle: CSSProperties & {
    '--restaurant-menu-empty-height': string
  } = {
    '--restaurant-menu-empty-height': menuEmptyHeight,
    scrollMarginTop: contentOffset,
  }
  const section =
    activeTab === 'info' ? (
      isInfoLoading ? (
        <p role="status" className="px-5 py-9 text-center">
          매장 정보를 불러오고 있어요.
        </p>
      ) : (
        <RestaurantInfoSection restaurant={restaurant} showLocationMap />
      )
    ) : activeTab === 'menu' ? (
      <RestaurantMenuListSection
        emptyDescription={menuEmptyDescription}
        menus={restaurant.menus}
        hasMoreMenus={content.hasMoreMenus}
        isMenuListError={content.isMenuListError}
        isLoading={content.isMenuListLoading}
        isNextPageError={content.isMenuNextPageError}
        loadMoreRef={content.menuLoadMoreRef}
        onPressMenuItem={onPressMenuItem}
        onRetryMenuList={content.onRetryMenuList}
      />
    ) : activeTab === 'photo' ? (
      <RestaurantPhotoSection
        key={restaurant.id}
        model={photos}
        onPressReviewPhoto={openReviewPhoto}
        onResetScroll={() => {
          setSelection(undefined)
          onResetPhotoScroll()
        }}
      />
    ) : (
      <RestaurantReviewSection
        onBeforeReviewLogin={onBeforeReviewLogin}
        restaurantId={restaurant.id}
        restaurantName={restaurant.name}
        rating={restaurant.rating}
        reviewCount={restaurant.reviewCount}
        ratingDistribution={restaurant.ratingDistribution}
        reviews={restaurant.reviews}
        hasMoreReviews={content.hasMoreReviews}
        isReviewListError={content.isReviewListError}
        isNextPageError={content.isReviewNextPageError}
        isReviewListLoading={content.isReviewListLoading}
        loadMoreRef={content.reviewLoadMoreRef}
        selectedSort={content.selectedReviewSort}
        onPressReviewImage={(reviewId, reviewImageId) =>
          openReviewPhoto({ reviewId, reviewImageId })
        }
        onPressWriteReview={onPressWriteReview}
        onRetryReviewList={content.onRetryReviewList}
        onSelectSort={content.onSelectReviewSort}
      />
    )
  return (
    <>
      <div aria-hidden="true" ref={markerRef} />
      <PageFixedArea enabled={tabBarPosition === 'fixed'}>
        <div
          className={cn(
            'z-fixed bg-white',
            tabBarPosition === 'fixed'
              ? 'fixed inset-x-0 mx-auto w-full max-w-[var(--app-mobile-max-width,100%)]'
              : tabBarPosition,
          )}
          style={
            tabBarPosition === 'relative' ? undefined : { top: headerHeight }
          }
          data-fixed={tabBarPosition === 'fixed'}
          data-page-scroll-top={tabBarPosition === 'fixed' ? '' : undefined}
          data-testid="restaurant-detail-tab-sticky-container"
          ref={tabBarRef}
        >
          <RestaurantDetailTabs
            adaptiveHeight={tabBarRef !== undefined}
            activeTab={activeTab}
            onTabChange={(tab) => {
              if (tab !== activeTab) setSelection(undefined)
              content.onTabChange(tab)
            }}
            reviewCount={restaurant.reviewCount}
            photoCount={photos.enabled ? photos.counts?.all : undefined}
          />
        </div>
      </PageFixedArea>
      {tabBarPosition === 'fixed' && (
        <div aria-hidden="true" style={{ height: tabBarHeight }} />
      )}
      <div
        ref={panelRef}
        role="tabpanel"
        aria-label={
          RESTAURANT_DETAIL_TABS.find(({ value }) => value === activeTab)?.label
        }
        style={sectionStyle}
      >
        {target && reviewPhotos.isFetching && (
          <p role="status" className="sr-only">
            리뷰 사진을 불러오고 있어요.
          </p>
        )}
        {target &&
          reviewPhotos.isError &&
          !checkIsNotFoundError(reviewPhotos.error) && (
            <p role="alert" className="typo-body-5 text-primary-200 px-5 py-3">
              리뷰 사진을 불러오지 못했어요.
            </p>
          )}
        {section}
      </div>
      {target && reviewPhotos.isSuccess && (
        <ReviewImageViewer
          {...reviewPhotos.data}
          open
          onClose={() => setSelection(undefined)}
        />
      )}
    </>
  )
}
