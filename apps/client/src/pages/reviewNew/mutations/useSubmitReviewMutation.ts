import { useMutation, useQueryClient } from '@tanstack/react-query'

import { pointQueryKeys } from '@/features/point/queries/pointQueryKeys'
import { uploadReviewImages } from '@/features/review/api/uploadReviewImages'
import { useImageUpload } from '@/shared/hooks/useImageUpload'
import { restaurantDetailQueryKeys } from '@/features/restaurantDetail/queries/restaurantDetailQueryKeys'
import { restaurantPhotoQueryKeys } from '@/features/restaurantDetail/queries/restaurantPhotoQueryOptions'
import { myReviewQueryKeys } from '@/features/review/queries/myReviewQueryKeys'
import { visitedReservationQueryKeys } from '@/features/review/queries/visitedReservationQueryKeys'
import {
  createReview,
  type CreateReviewBody,
} from '@/pages/reviewNew/api/createReview'
import { reviewNewQueryKeys } from '@/pages/reviewNew/queries/reviewNewQueryKeys'

export interface SubmitReviewVariables extends Omit<
  CreateReviewBody,
  'imageAssetIds'
> {
  photoFiles: File[]
  restaurantId?: number
}

export const useSubmitReviewMutation = (reservationId?: number | null) => {
  const images = useImageUpload('REVIEW', reservationId)
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      content,
      keywordCodes,
      photoFiles,
      rating,
      reservationId,
    }: SubmitReviewVariables) => {
      const imageAssetIds = await uploadReviewImages(photoFiles, images.upload)
      return images.submit(photoFiles, () =>
        createReview({
          content,
          imageAssetIds,
          keywordCodes,
          rating,
          reservationId,
        }),
      )
    },
    onSuccess: (_, variables) => {
      const invalidateTasks = [
        queryClient.invalidateQueries({ queryKey: pointQueryKeys.myBalance() }),
        queryClient.invalidateQueries({
          queryKey: reviewNewQueryKeys.context(variables.reservationId),
          refetchType: 'none',
        }),
        queryClient.invalidateQueries({ queryKey: myReviewQueryKeys.count() }),
        queryClient.invalidateQueries({ queryKey: myReviewQueryKeys.lists() }),
        queryClient.invalidateQueries({
          queryKey: visitedReservationQueryKeys.all,
        }),
      ]

      if (variables.restaurantId !== undefined) {
        invalidateTasks.push(
          queryClient.invalidateQueries({
            queryKey: restaurantDetailQueryKeys.detail(variables.restaurantId),
          }),
          queryClient.invalidateQueries({
            queryKey: restaurantPhotoQueryKeys.restaurant(
              variables.restaurantId,
            ),
          }),
        )
      }

      return Promise.all(invalidateTasks)
    },
  })
}
