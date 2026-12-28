import { useMemo, useState } from 'react'
import type { InfiniteData } from '@tanstack/react-query'
import {
  generatePath,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { getRestaurantReviewNewPath } from '@/app/router/routePaths'
import type { MyReviewsData } from '@/features/review/api/getMyReviews'
import type { VisitedReservationListData } from '@/features/review/api/getVisitedReservations'
import { useDeleteReviewMutation } from '@/features/review/mutations/useDeleteReviewMutation'
import { useMyReviewCountQuery } from '@/features/review/queries/useMyReviewCountQuery'
import { useVisitedReservationsInfiniteQuery } from '@/features/review/queries/visitedReservations'
import {
  MY_REVIEW_TAB_ITEMS,
  type MyReviewTabTypes,
} from '@/pages/myReviews/constants/myReviewTabs'
import { useMyReviewsInfiniteQuery } from '@/pages/myReviews/queries/myReviewsQueries'
import {
  toWritableReview,
  toWrittenReview,
} from '@/pages/myReviews/utils/myReviewViewModel'
import {
  createListReturnStore,
  getSessionListReturnKey,
  useInfiniteScrollTrigger,
  useListReturnRestoration,
} from '@/shared/hooks'

const writableReturnStore =
  createListReturnStore<
    InfiniteData<VisitedReservationListData, number | undefined>
  >()
const writtenReturnStore =
  createListReturnStore<InfiniteData<MyReviewsData, number | undefined>>()

export const useMyReviewsPage = () => {
  const navigate = useNavigate()
  const { key } = useLocation()
  const locationKey = getSessionListReturnKey(key)
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab: MyReviewTabTypes =
    searchParams.get('tab') === MY_REVIEW_TAB_ITEMS.written.value
      ? MY_REVIEW_TAB_ITEMS.written.value
      : MY_REVIEW_TAB_ITEMS.writable.value
  const [openedMenuReviewId, setOpenedMenuReviewId] = useState<string | null>(
    null,
  )
  const isWritableTab = activeTab === MY_REVIEW_TAB_ITEMS.writable.value
  const writableQuery = useVisitedReservationsInfiniteQuery(
    { reviewStatus: 'unreviewed', size: 20 },
    isWritableTab,
    isWritableTab ? writableReturnStore.querySeed(locationKey) : undefined,
  )
  const writtenQuery = useMyReviewsInfiniteQuery(
    !isWritableTab,
    isWritableTab ? undefined : writtenReturnStore.querySeed(locationKey),
  )
  const writableReturn = useListReturnRestoration({
    locationKey,
    ready: isWritableTab && !!writableQuery.data,
    store: writableReturnStore,
    query: writableQuery,
    target: 'page',
  })
  const writtenReturn = useListReturnRestoration({
    locationKey,
    ready: !isWritableTab && !!writtenQuery.data,
    store: writtenReturnStore,
    query: writtenQuery,
    target: 'page',
  })
  const reviewCountQuery = useMyReviewCountQuery()
  const deleteReviewMutation = useDeleteReviewMutation()

  const writableReviews = useMemo(
    () =>
      (writableQuery.data?.pages ?? []).flatMap((page) =>
        (page.content ?? []).map(toWritableReview),
      ),
    [writableQuery.data?.pages],
  )
  const writtenReviews = useMemo(
    () =>
      (writtenQuery.data?.pages ?? []).flatMap((page) =>
        (page.content ?? []).map(toWrittenReview),
      ),
    [writtenQuery.data?.pages],
  )
  const writableCount = writableQuery.data?.pages[0]?.totalCount
  const writtenCount = reviewCountQuery.data?.myReviewCount

  const tabItems = useMemo(
    () => [
      {
        ...MY_REVIEW_TAB_ITEMS.writable,
        count: writableCount,
      },
      {
        ...MY_REVIEW_TAB_ITEMS.written,
        count: writtenCount,
      },
    ],
    [writableCount, writtenCount],
  )

  const activeQuery = isWritableTab ? writableQuery : writtenQuery
  const { isRestoringPages } = isWritableTab ? writableReturn : writtenReturn
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = activeQuery
  const loadMoreRef = useInfiniteScrollTrigger<HTMLDivElement>({
    enabled: !isRestoringPages && hasNextPage && !isFetchingNextPage,
    isLoading: isFetchingNextPage,
    onIntersect: () => {
      if (isRestoringPages || !hasNextPage || isFetchingNextPage) {
        return
      }

      return fetchNextPage().catch(() => {})
    },
    rootMargin: '160px 0px',
  })

  const handleBack = () => {
    navigate(ROUTES.mypage)
  }

  const handleChangeTab = (value: MyReviewTabTypes) => {
    setSearchParams(
      value === MY_REVIEW_TAB_ITEMS.written.value ? { tab: value } : {},
      { replace: true },
    )
    setOpenedMenuReviewId(null)
  }

  const handleNavigateToReviewNew = (
    restaurantId: string,
    reservationId: string,
  ) => {
    writableReturn.capture()
    navigate(getRestaurantReviewNewPath(restaurantId, reservationId))
  }

  const handleNavigateToReviewDetail = (reviewId: string) => {
    writtenReturn.capture()
    navigate(generatePath(ROUTES.reviewDetail, { reviewId }), {
      state: { fromReviewList: true },
    })
  }

  const handleNavigateToReviewEdit = (reviewId: string) => {
    writtenReturn.capture()
    navigate(generatePath(ROUTES.reviewEdit, { reviewId }))
  }

  const handleNavigateToTodayRestaurant = () => {
    navigate(ROUTES.todayRestaurant)
  }

  const handleToggleReviewMenu = (reviewId: string) => {
    setOpenedMenuReviewId((currentReviewId) =>
      currentReviewId === reviewId ? null : reviewId,
    )
  }

  const handleCloseReviewMenu = () => {
    setOpenedMenuReviewId(null)
  }

  const handleDeleteReview = async (reviewId: string) => {
    setOpenedMenuReviewId(null)
    await deleteReviewMutation.mutateAsync(Number(reviewId))
  }

  const handleRetry = () => {
    void activeQuery.refetch()
  }

  return {
    activeTab,
    currentCount: isWritableTab ? writableCount : writtenCount,
    isDeletePending: deleteReviewMutation.isPending,
    isError: activeQuery.isError,
    isFetchingNextPage,
    isRestoringPages,
    isPending: activeQuery.isPending,
    isWritableTab,
    loadMoreRef,
    openedMenuReviewId,
    pendingDeleteReviewId: deleteReviewMutation.variables,
    tabItems,
    writableReviews,
    writtenReviews,
    handleBack,
    handleChangeTab,
    handleCloseReviewMenu,
    handleDeleteReview,
    handleNavigateToReviewDetail,
    handleNavigateToReviewEdit,
    handleNavigateToReviewNew,
    handleNavigateToTodayRestaurant,
    handleRetry,
    handleToggleReviewMenu,
  }
}
