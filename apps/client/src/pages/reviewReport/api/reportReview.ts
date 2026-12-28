import { isApiError } from '@/shared/api/apiError'
import type { components } from '@/shared/api/generated/openapi'
import { request } from '@/shared/api/request'

type ReportReviewBody = components['schemas']['ReportReviewRequest']
export type ReviewReportReason = NonNullable<ReportReviewBody['reason']>

export const reportReview = async (
  reviewId: number,
  body: ReportReviewBody,
) => {
  try {
    await request<never>(`/api/v1/reviews/${reviewId}/reports`, {
      method: 'POST',
      json: body,
    })
    return 'submitted'
  } catch (error) {
    if (
      isApiError(error) &&
      error.status === 409 &&
      error.code === 'REVIEW-011'
    ) {
      return 'already-reported'
    }
    throw error
  }
}
