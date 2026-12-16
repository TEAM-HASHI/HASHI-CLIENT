import { isReviewAuthSession } from '@/shared/auth/authSession'
import { REVIEW_READ_ONLY_MESSAGE } from '@/shared/auth/reviewSessionMessage'

export class ReviewReservationWriteBlocked extends Error {
  constructor() {
    super(REVIEW_READ_ONLY_MESSAGE)
  }
}

export const assertReservationWriteAllowed = () => {
  if (isReviewAuthSession()) throw new ReviewReservationWriteBlocked()
}
