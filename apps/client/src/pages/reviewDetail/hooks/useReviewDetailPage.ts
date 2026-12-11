import { useMemo, useState } from 'react'
import {
  generatePath,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { useDeleteReviewMutation } from '@/features/review/mutations/useDeleteReviewMutation'
import { useMyReviewDetailQuery } from '@/features/review/queries/useMyReviewDetailQuery'
import { toReviewDetail } from '@/pages/reviewDetail/utils/reviewDetailViewModel'
import { hasInAppBackEntry } from '@/shared/navigation/nativeNavigation'

const parseReviewId = (value: string | undefined) => {
  if (!value || !/^[1-9]\d*$/.test(value)) {
    return null
  }

  const reviewId = Number(value)

  return Number.isSafeInteger(reviewId) ? reviewId : null
}

const WRITTEN_REVIEWS_LOCATION = {
  pathname: ROUTES.myReviews,
  search: '?tab=written',
}

const getReviewDetailReturnTo = (state: unknown) => {
  if (typeof state !== 'object' || state === null || !('returnTo' in state)) {
    return undefined
  }

  const returnTo = (state as { returnTo?: unknown }).returnTo

  return typeof returnTo === 'string' && returnTo.startsWith('/')
    ? returnTo
    : undefined
}

export const useReviewDetailPage = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { reviewId } = useParams()
  const validReviewId = parseReviewId(reviewId)
  const returnTo = getReviewDetailReturnTo(location.state)
  const reviewDetailQuery = useMyReviewDetailQuery(validReviewId)
  const deleteReviewMutation = useDeleteReviewMutation()
  const reviewDetail = useMemo(
    () =>
      reviewDetailQuery.data
        ? toReviewDetail(reviewDetailQuery.data)
        : undefined,
    [reviewDetailQuery.data],
  )
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)

  const handleBackClick = () => {
    if (location.state?.fromReviewList === true && hasInAppBackEntry()) {
      navigate(-1)
      return
    }
    navigate(returnTo ?? WRITTEN_REVIEWS_LOCATION)
  }

  const handleDeleteClick = () => {
    setIsDeleteDialogOpen(true)
  }

  const handleDeleteDialogOpenChange = (open: boolean) => {
    setIsDeleteDialogOpen(open)
  }

  const handleConfirmDeleteClick = async () => {
    if (validReviewId === null) {
      return
    }

    try {
      await deleteReviewMutation.mutateAsync(validReviewId)
      setIsDeleteDialogOpen(false)
      navigate(WRITTEN_REVIEWS_LOCATION)
    } catch {
      // 실패 안내는 공통 mutation error policy에서 처리합니다.
    }
  }

  const handleEditClick = () => {
    if (validReviewId === null) {
      return
    }

    navigate(
      generatePath(ROUTES.reviewEdit, {
        reviewId: String(validReviewId),
      }),
    )
  }

  const handleRetryClick = () => {
    void reviewDetailQuery.refetch()
  }

  return {
    isError: validReviewId === null || reviewDetailQuery.isError,
    isDeleteDialogOpen,
    isDeletePending: deleteReviewMutation.isPending,
    isInvalidReviewId: validReviewId === null,
    isPending: validReviewId !== null && reviewDetailQuery.isPending,
    reviewDetail,
    handleBackClick,
    handleConfirmDeleteClick,
    handleDeleteClick,
    handleDeleteDialogOpenChange,
    handleEditClick,
    handleRetryClick,
  }
}
