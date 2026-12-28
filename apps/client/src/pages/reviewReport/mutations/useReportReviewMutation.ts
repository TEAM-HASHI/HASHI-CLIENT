import {
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query'

import type { RestaurantReviewListData } from '@/features/restaurantDetail/api/getRestaurantReviews'
import { restaurantDetailQueryKeys } from '@/features/restaurantDetail/queries/restaurantDetailQueryKeys'
import {
  reportReview,
  type ReviewReportReason,
} from '@/pages/reviewReport/api/reportReview'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { captureError } from '@/shared/lib/sentry'

export const useReportReviewMutation = () => {
  const client = useQueryClient()

  return useMutation({
    onError: (error) => captureError(error),
    mutationFn: ({
      reviewId,
      reason,
      detail,
    }: {
      reviewId: number
      reason: ReviewReportReason
      detail: string
      restaurantId: number
      sessionVersion: number
    }) =>
      reportReview(reviewId, { reason, detail: detail.trim() || undefined }),
    onSuccess: async (_, { restaurantId, reviewId, sessionVersion }) => {
      if (getAuthSessionVersion() !== sessionVersion) return

      const reviews = {
        queryKey: restaurantDetailQueryKeys.reviewLists(
          restaurantId,
          sessionVersion,
        ),
      }
      await client.cancelQueries(reviews)
      if (getAuthSessionVersion() !== sessionVersion) return

      client.setQueriesData<InfiniteData<RestaurantReviewListData>>(
        reviews,
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              reviews: page.reviews.map((review) =>
                review.reviewId === reviewId
                  ? { ...review, reported: true }
                  : review,
              ),
            })),
          },
      )
      void client.invalidateQueries(reviews)
    },
  })
}
