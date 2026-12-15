import type { components } from '@/shared/api/generated/openapi'
import { request } from '@/shared/api/request'

type BlockReviewAuthorResponse =
  components['schemas']['BlockReviewAuthorResponse']

export const blockReviewAuthor = async (reviewId: number) => {
  const response = await request<BlockReviewAuthorResponse>(
    `/api/v1/reviews/${reviewId}/author-blocks`,
    { method: 'POST' },
  )

  if (!Array.isArray(response?.hiddenReviewIds)) {
    throw new Error('Invalid review author block response')
  }

  return response.hiddenReviewIds
}
