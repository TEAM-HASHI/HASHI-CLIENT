import { PencilIcon } from '@hashi/hds-icons'
import {
  Avatar,
  Button,
  Chip,
  ExpandableText,
  StarRating,
  showToast,
  Thumbnail,
} from '@hashi/hds-ui'
import { useRef, useState, type CSSProperties, type Ref } from 'react'

import { ReviewKeywordBadge } from '@/features/review/components'
import { ReviewModerationDialog } from '@/features/restaurantDetail/components/ReviewModerationDialog'
import { ReviewModerationMenu } from '@/features/restaurantDetail/components/ReviewModerationMenu'
import { showReviewModerationSuccess } from '@/features/restaurantDetail/components/ReviewModerationToast'
import { useBlockReviewAuthorMutation } from '@/features/restaurantDetail/mutations/useBlockReviewAuthorMutation'
import { useAuthSessionVersion } from '@/shared/hooks/useAuthSessionVersion'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import graphicBillUrl from '@/features/restaurantDetail/assets/graphic-bill.svg'
import { RestaurantReviewListSkeleton } from '@/features/restaurantDetail/components/RestaurantReviewListSkeleton'
import {
  RATING_DISTRIBUTION,
  REVIEW_SORT_OPTIONS,
  type ReviewSortValue,
} from '@/features/restaurantDetail/constants/restaurantReview'
import type {
  RestaurantRatingDistribution,
  RestaurantReview,
} from '@/features/restaurantDetail/types/restaurantDetail'
import { ListEmptyState } from '@/shared/components/listEmptyState'
import { cn } from '@/shared/utils'

interface RestaurantReviewSectionProps {
  restaurantId: string
  rating: number
  restaurantName: string
  reviewCount: number
  ratingDistribution: RestaurantRatingDistribution
  reviews: RestaurantReview[]
  hasMoreReviews: boolean
  isReviewListError?: boolean
  isNextPageError?: boolean
  isReviewListLoading: boolean
  loadMoreRef: Ref<HTMLDivElement>
  selectedSort: ReviewSortValue
  onPressReviewImage: (reviewId: number, reviewImageId: number) => void
  onBeforeReviewLogin?: () => void
  onPressWriteReview: () => void
  onRetryReviewList?: () => void
  onSelectSort: (sort: ReviewSortValue) => void
}

const REVIEW_CONTENT_WIDTH_CLASS_NAME = 'mx-5'
const HORIZONTAL_SCROLL_CLASS_NAME =
  'flex [scrollbar-width:none] gap-2 overflow-x-auto [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden'
const REVIEW_STAR_RATING_CLASS_NAME =
  '[&&]:gap-0 [&_[data-state=filled]_svg]:text-primary-400 [&_[data-state=half]_span_svg]:text-primary-400'
const REVIEW_WRITE_ICON_CLASS_NAME =
  'size-6 [&_path:first-child]:fill-primary-100 [&_path:last-child]:stroke-primary-100'

interface RatingDistributionProps {
  className?: string
  distribution: RestaurantRatingDistribution
  totalCount: number
}

type RatingDistributionStyle = CSSProperties & {
  '--restaurant-rating-distribution-scale': string
}

const RATING_DISTRIBUTION_COUNT_BY_SCORE = {
  5: 'five',
  4: 'four',
  3: 'three',
  2: 'two',
  1: 'one',
} as const satisfies Record<
  (typeof RATING_DISTRIBUTION)[number],
  keyof RestaurantRatingDistribution
>

const getRatingDistributionScale = (count: number, totalCount: number) => {
  if (totalCount <= 0) {
    return 0
  }

  return Math.min(1, Math.max(0, count / totalCount))
}

const RatingDistribution = ({
  className,
  distribution,
  totalCount,
}: RatingDistributionProps) => {
  return (
    <div className={cn('flex w-[170px] flex-col', className)}>
      {RATING_DISTRIBUTION.map((score) => {
        const count = distribution[RATING_DISTRIBUTION_COUNT_BY_SCORE[score]]
        const scale = getRatingDistributionScale(count, totalCount)

        return (
          <div
            aria-label={`${score}점 리뷰 ${count}개`}
            className="flex h-[19px] w-full items-center justify-between"
            key={score}
          >
            <span className="typo-caption-3 text-primary-200 w-3 text-center">
              {score}
            </span>
            <div className="bg-secondary-200 h-[3px] max-w-[150px] min-w-0 flex-1 overflow-hidden rounded-full">
              <div
                className="animate-restaurant-rating-distribution bg-primary-400 h-full rounded-full"
                style={
                  {
                    '--restaurant-rating-distribution-scale': String(scale),
                  } as RatingDistributionStyle
                }
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export const RestaurantReviewSection = ({
  restaurantId,
  rating,
  restaurantName,
  reviewCount,
  ratingDistribution,
  reviews,
  hasMoreReviews,
  isReviewListError = false,
  isNextPageError = false,
  isReviewListLoading,
  loadMoreRef,
  selectedSort,
  onPressReviewImage,
  onBeforeReviewLogin,
  onPressWriteReview,
  onRetryReviewList,
  onSelectSort,
}: RestaurantReviewSectionProps) => {
  const sessionVersion = useAuthSessionVersion()
  const [blockTarget, setBlockTarget] = useState<{
    reviewId: string
    sessionVersion: number
  } | null>(null)
  const { mutateAsync, isPending } = useBlockReviewAuthorMutation()
  const blocking = useRef(false)
  const activeBlockTarget =
    blockTarget?.sessionVersion === sessionVersion ? blockTarget : null

  const blockReviewer = async () => {
    if (
      !activeBlockTarget ||
      blocking.current ||
      getAuthSessionVersion() !== sessionVersion
    )
      return
    blocking.current = true
    try {
      await mutateAsync({
        reviewId: Number(activeBlockTarget.reviewId),
        restaurantId: Number(restaurantId),
        sessionVersion,
      })
      if (getAuthSessionVersion() !== sessionVersion) return
      setBlockTarget(null)
      showReviewModerationSuccess('사용자를 차단했어요.')
    } catch {
      if (getAuthSessionVersion() === sessionVersion)
        showToast({ children: '사용자를 차단하지 못했어요.' })
    } finally {
      blocking.current = false
    }
  }

  return (
    <section aria-label="리뷰" className="pb-8">
      <div className="relative h-[171px]">
        <div className="absolute top-[54px] left-[10.69%] flex w-[90px] flex-col items-center gap-2">
          <div className="flex flex-col items-center">
            <p className="typo-sub-header-1 text-primary-200">
              {rating.toFixed(1)}
            </p>
            <p className="typo-body-8 text-cool-gray-600">({reviewCount})</p>
          </div>
          <StarRating
            className={REVIEW_STAR_RATING_CLASS_NAME}
            size="sm"
            value={rating}
          />
        </div>
        <RatingDistribution
          className="absolute top-7 right-[10.69%] w-[43.26%] max-w-[170px]"
          distribution={ratingDistribution}
          totalCount={reviewCount}
        />
      </div>

      <div
        className={cn(
          'bg-cool-gray-50 flex min-h-[150px] flex-col items-center rounded-[10px] px-4 py-4',
          REVIEW_CONTENT_WIDTH_CLASS_NAME,
        )}
      >
        <div className="flex w-full flex-col items-center gap-2">
          <div className="flex w-full items-center justify-between gap-7">
            <div className="text-primary-200 flex min-w-0 flex-1 flex-col gap-1">
              <p className="typo-sub-header-2 truncate">{restaurantName}</p>
              <p className="typo-body-4 break-keep">
                다녀오셨나요? 리뷰를 남겨보세요!
              </p>
            </div>
            <img
              alt=""
              aria-hidden="true"
              className="size-[74px] shrink-0"
              src={graphicBillUrl}
            />
          </div>
          <Button
            className="bg-cool-gray-600 typo-body-5 h-9 w-full"
            leftIcon={<PencilIcon className={REVIEW_WRITE_ICON_CLASS_NAME} />}
            onClick={onPressWriteReview}
            size="sm"
            variant="primary"
          >
            리뷰 작성하기
          </Button>
        </div>
      </div>

      <div className="pt-4">
        <div className={REVIEW_CONTENT_WIDTH_CLASS_NAME}>
          <h2 className="typo-sub-header-1 text-primary-200 flex gap-1">
            리뷰 <span className="text-warm-gray-300">{reviewCount}</span>
          </h2>
          {reviewCount > 0 ? (
            <div className="border-warm-gray-50 mt-4 flex h-[46px] gap-2 border-b">
              {REVIEW_SORT_OPTIONS.map((option) => (
                <Chip
                  className="h-8 px-3 py-0"
                  key={option.value}
                  onSelectedChange={() => onSelectSort(option.value)}
                  selected={selectedSort === option.value}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          ) : null}
        </div>

        <div className={REVIEW_CONTENT_WIDTH_CLASS_NAME}>
          {isReviewListLoading ? (
            <RestaurantReviewListSkeleton />
          ) : isReviewListError ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-4 text-center">
              <p className="typo-body-4 text-primary-200">
                리뷰를 불러오지 못했어요.
              </p>
              {onRetryReviewList ? (
                <Button
                  className="bg-cool-gray-600 typo-body-5 h-10 w-full max-w-[240px]"
                  onClick={onRetryReviewList}
                  size="sm"
                  variant="primary"
                >
                  리뷰 다시 불러오기
                </Button>
              ) : null}
            </div>
          ) : reviews.length === 0 ? (
            <ListEmptyState description="작성된 리뷰가 없습니다." />
          ) : (
            reviews.map((review) => (
              <article
                className="border-warm-gray-100 flex min-w-0 flex-col gap-4 border-b pt-5 pb-7 last:border-b-0 last:pb-0"
                key={`${selectedSort}:${review.id}`}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Avatar
                      alt={`${review.reviewerName} 프로필 이미지`}
                      size="sm"
                      src={review.reviewerProfileImageUrl}
                    />
                    <h3 className="typo-sub-header-2 text-primary-200">
                      {review.reviewerName}
                    </h3>
                    {!review.mine && (
                      <ReviewModerationMenu
                        onBeforeReviewLogin={onBeforeReviewLogin}
                        key={review.id}
                        reported={review.reported === true}
                        onBlock={() =>
                          setBlockTarget({
                            reviewId: review.id,
                            sessionVersion,
                          })
                        }
                        restaurantId={restaurantId}
                        reviewId={review.id}
                        reviewerName={review.reviewerName}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <StarRating
                      className={REVIEW_STAR_RATING_CLASS_NAME}
                      size="sm"
                      value={review.rating}
                    />
                    <time className="typo-body-6 text-cool-gray-600">
                      {review.date}
                    </time>
                  </div>
                  <ExpandableText
                    className="[&_p]:typo-long-body-1 [&_p]:text-primary-200 [&_button]:text-cool-gray-600"
                    text={review.content}
                  />
                </div>

                <div className={cn('w-full', HORIZONTAL_SCROLL_CLASS_NAME)}>
                  {review.images.map((imageUrl, index) => {
                    const reviewImageId = review.previewImageIds?.[index]
                    const Photo = reviewImageId ? 'button' : 'div'

                    return (
                      <Photo
                        className="bg-primary-100 size-[135px] shrink-0 overflow-hidden"
                        key={`${review.id}-${index}`}
                        {...(reviewImageId && {
                          'aria-label': `리뷰 이미지 ${index + 1}`,
                          onClick: () =>
                            onPressReviewImage(
                              Number(review.id),
                              reviewImageId,
                            ),
                          type: 'button' as const,
                        })}
                      >
                        <Thumbnail alt="" size="lg" src={imageUrl} />
                      </Photo>
                    )
                  })}
                </div>

                <div className={HORIZONTAL_SCROLL_CLASS_NAME}>
                  {review.keywords.map((keyword) => (
                    <ReviewKeywordBadge
                      className="h-8"
                      key={keyword}
                      keyword={keyword}
                    />
                  ))}
                </div>
              </article>
            ))
          )}
          {isNextPageError ? (
            <div className="flex flex-col items-center gap-3 py-5">
              <p role="alert">리뷰를 더 불러오지 못했어요.</p>
              <Button size="sm" onClick={onRetryReviewList}>
                리뷰 다시 불러오기
              </Button>
            </div>
          ) : !isReviewListLoading && hasMoreReviews ? (
            <div
              ref={loadMoreRef}
              aria-hidden="true"
              className="h-1"
              data-testid="restaurant-review-load-more"
            />
          ) : null}
        </div>
      </div>
      {activeBlockTarget && (
        <ReviewModerationDialog
          confirmLabel="차단하기"
          description={
            <>
              차단하면 서로의 게시글과 리뷰를 볼 수 없으며,
              <br />
              차단 후에는 해제할 수 없습니다.
            </>
          }
          onClose={() => setBlockTarget(null)}
          onConfirm={() => void blockReviewer()}
          open
          pending={isPending}
          title="이 유저를 차단할까요?"
        />
      )}
    </section>
  )
}
