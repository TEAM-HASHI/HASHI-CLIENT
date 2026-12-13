import { useMutation, useQueryClient } from '@tanstack/react-query'

import { restaurantDetailQueryKeys } from '@/features/restaurantDetail/queries/restaurantDetailQueryKeys'
import { restaurantPhotoQueryKeys } from '@/features/restaurantDetail/queries/restaurantPhotoQueryOptions'
import { uploadReviewImages } from '@/features/review/api/uploadReviewImages'
import { useImageUpload } from '@/shared/hooks/useImageUpload'
import { myReviewQueryKeys } from '@/features/review/queries/myReviewQueryKeys'
import {
  updateReview,
  type UpdateReviewBody,
} from '@/pages/reviewEdit/api/updateReview'

export interface UpdateReviewVariables extends Omit<
  UpdateReviewBody,
  'images'
> {
  reviewId: number
  restaurantId?: number
  existingReviewImageIds: number[]
  photoFiles: File[]
}

export const useUpdateReviewMutation = (reviewId?: number | null) => {
  const images = useImageUpload('REVIEW', reviewId)
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      reviewId,
      rating,
      keywordCodes,
      content,
      existingReviewImageIds,
      photoFiles,
    }: UpdateReviewVariables) => {
      const uploadedImageAssetIds = await uploadReviewImages(
        photoFiles,
        images.upload,
      )
      return images.submit(photoFiles, () =>
        updateReview(reviewId, {
          rating,
          keywordCodes,
          content,
          images: [
            ...existingReviewImageIds.map((reviewImageId) => ({
              reviewImageId,
            })),
            ...uploadedImageAssetIds.map((imageAssetId) => ({ imageAssetId })),
          ],
        }),
      )
    },
    onSuccess: (_, variables) => {
      const invalidateTasks = [
        queryClient.invalidateQueries({
          queryKey: myReviewQueryKeys.detail(variables.reviewId),
          refetchType: 'all',
        }),
        queryClient.invalidateQueries({
          queryKey: myReviewQueryKeys.editContext(variables.reviewId),
          refetchType: 'all',
        }),
        queryClient.invalidateQueries({ queryKey: myReviewQueryKeys.lists() }),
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
