import type { Ref } from 'react'

import { MagazineListItem } from '@/pages/magazines/components/MagazineListItem'
import type { RecommendedMagazine } from '@/pages/magazines/types'
import { ListEmptyState } from '@/shared/components/listEmptyState'

interface Props {
  hasNextPage: boolean
  isError: boolean
  isFetchingNextPage: boolean
  isLoading: boolean
  isNextPageError: boolean
  loadMoreRef: Ref<HTMLLIElement>
  magazines: RecommendedMagazine[]
  onRetry: () => void
  onRetryNextPage: () => void
}

const renderSkeletonItems = () => {
  return Array.from({ length: 4 }, (_, index) => (
    <li
      aria-hidden="true"
      className="border-warm-gray-50 grid min-h-[136px] grid-cols-[minmax(0,1fr)_156px] gap-[29px] border-b pt-4 pb-3 last:border-b-0"
      key={index}
    >
      <div className="flex min-w-0 flex-col gap-3">
        <div className="bg-secondary-200 h-5 w-full rounded-[4px]" />
        <div className="bg-secondary-200 h-5 w-4/5 rounded-[4px]" />
        <div className="bg-secondary-200 mt-auto h-4 w-24 rounded-[4px]" />
      </div>
      <div className="bg-secondary-200 aspect-[156/88] w-[156px] rounded-[5px]" />
    </li>
  ))
}

export const RecommendedMagazineSection = ({
  hasNextPage,
  isError,
  isFetchingNextPage,
  isLoading,
  isNextPageError,
  loadMoreRef,
  magazines,
  onRetry,
  onRetryNextPage,
}: Props) => {
  const shouldRenderList =
    magazines.length > 0 || hasNextPage || isFetchingNextPage
  const shouldRenderEmptyState =
    magazines.length === 0 && !hasNextPage && !isFetchingNextPage

  if (isLoading) {
    return (
      <section aria-label="추천 매거진 목록" className="pt-2.5">
        <ul className="flex flex-col px-5">{renderSkeletonItems()}</ul>
      </section>
    )
  }

  if (isError) {
    return (
      <section aria-label="추천 매거진 목록" className="px-5 pt-2.5">
        <div className="bg-cool-gray-50 rounded-lg px-5 py-8 text-center">
          <p className="typo-body-3 text-cool-gray-600">
            매거진을 불러오지 못했어요.
          </p>
          <button
            className="typo-body-6 text-primary-200 mt-3"
            onClick={onRetry}
            type="button"
          >
            다시 시도
          </button>
        </div>
      </section>
    )
  }

  return (
    <section aria-label="추천 매거진 목록" className="pt-2.5">
      {shouldRenderList ? (
        <ul className="flex flex-col px-5">
          {magazines.map((magazine) => (
            <MagazineListItem key={magazine.id} magazine={magazine} />
          ))}
          {hasNextPage && !isNextPageError && (
            <li
              aria-hidden="true"
              className="h-px"
              data-testid="magazine-list-load-more"
              ref={loadMoreRef}
            />
          )}
          {isFetchingNextPage ? renderSkeletonItems().slice(0, 1) : null}
          {isNextPageError ? (
            <li className="py-4 text-center">
              <p className="typo-body-6 text-cool-gray-600">
                다음 매거진을 불러오지 못했어요.
              </p>
              <button
                className="typo-body-6 text-primary-200 mt-2"
                onClick={onRetryNextPage}
                type="button"
              >
                다시 시도
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
      {shouldRenderEmptyState ? (
        <div className="flex min-h-[calc(100dvh-var(--app-mobile-fixed-header-height))] items-center justify-center px-5 pb-20">
          <ListEmptyState
            className="min-h-0"
            description="매거진 리스트를 준비중이에요."
          />
        </div>
      ) : null}
    </section>
  )
}
