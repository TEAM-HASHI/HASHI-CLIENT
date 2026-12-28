import type { ReviewPhotoTarget } from '@/features/restaurantDetail/types/restaurantPhoto'
import type { components } from '@/shared/api/generated/openapi'
import { request } from '@/shared/api/request'

type ReviewPhotoDetailResponse =
  components['schemas']['ReviewPhotoDetailResponse']

interface GetReviewPhotosParams extends ReviewPhotoTarget {
  restaurantId: number
  signal?: AbortSignal
}

export const getReviewPhotos = async ({
  restaurantId,
  reviewId,
  reviewImageId,
  signal,
}: GetReviewPhotosParams) => {
  const response = await request<ReviewPhotoDetailResponse>(
    `/api/v1/restaurants/${restaurantId}/reviews/${reviewId}/photos`,
    {
      searchParams: { selectedReviewImageId: reviewImageId },
      signal,
      refreshExpiringToken: true,
      cache: 'no-store',
    },
  )

  if (
    response?.restaurantId !== restaurantId ||
    response.reviewId !== reviewId ||
    typeof response.selectedIndex !== 'number' ||
    !Array.isArray(response.photos) ||
    response.photos[response.selectedIndex]?.reviewImageId !== reviewImageId ||
    !response.reviewerNickname
  ) {
    throw new Error('Invalid review photo detail response')
  }

  return {
    ...response,
    selectedIndex: response.selectedIndex,
    photos: response.photos,
  }
}
