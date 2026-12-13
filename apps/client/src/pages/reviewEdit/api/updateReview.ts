import type { components } from '@/shared/api/generated/openapi'
import { request } from '@/shared/api/request'

type ReviewImage =
  | { reviewImageId: number; imageAssetId?: never }
  | { imageAssetId: string; reviewImageId?: never }

export type UpdateReviewBody = Omit<
  components['schemas']['UpdateReviewRequest'],
  'imageFileKeys' | 'images'
> & { images: ReviewImage[] }

export const updateReview = async (
  reviewId: number,
  body: UpdateReviewBody,
) => {
  await request<unknown>(`/api/v1/reviews/${reviewId}`, {
    method: 'patch',
    json: body,
  })
}
