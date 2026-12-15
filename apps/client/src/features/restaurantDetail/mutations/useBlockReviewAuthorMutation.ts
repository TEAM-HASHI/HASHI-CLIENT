import {
  matchQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query'

import { blockReviewAuthor } from '@/features/restaurantDetail/api/blockReviewAuthor'
import type { RestaurantReviewListData } from '@/features/restaurantDetail/api/getRestaurantReviews'
import { restaurantDetailQueryKeys } from '@/features/restaurantDetail/queries/restaurantDetailQueryKeys'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { captureError } from '@/shared/lib/sentry'

export const useBlockReviewAuthorMutation = () => {
  const client = useQueryClient()

  return useMutation({
    onError: (error) => captureError(error),
    mutationFn: ({
      reviewId,
    }: {
      reviewId: number
      restaurantId: number
      sessionVersion: number
    }) => blockReviewAuthor(reviewId),
    onSuccess: async (
      hiddenReviewIds,
      { reviewId, restaurantId, sessionVersion },
    ) => {
      if (getAuthSessionVersion() !== sessionVersion) return
      const reviews = {
        queryKey: restaurantDetailQueryKeys.reviewLists(
          restaurantId,
          sessionVersion,
        ),
      }

      await client.cancelQueries(reviews)
      if (getAuthSessionVersion() !== sessionVersion) return

      const hiddenIds = new Set([reviewId, ...hiddenReviewIds])
      client.setQueriesData<InfiniteData<RestaurantReviewListData>>(
        reviews,
        (data) =>
          data && {
            ...data,
            pages: data.pages.map((page) => ({
              ...page,
              reviews: page.reviews.filter(
                (review) => !hiddenIds.has(review.reviewId ?? 0),
              ),
            })),
          },
      )
      void client.invalidateQueries(reviews)

      // IDs only cover the current restaurant. Discard stale content that
      // the server must filter again before it can be displayed.
      void client.resetQueries({
        predicate: (query) =>
          query.meta?.reviewViewerSession === sessionVersion &&
          !matchQuery(reviews, query),
      })
    },
  })
}
