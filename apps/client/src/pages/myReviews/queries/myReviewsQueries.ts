import type { ListReturnQuerySeed } from '@/shared/hooks/useListReturnRestoration'
import { type InfiniteData, useInfiniteQuery } from '@tanstack/react-query'

import {
  getMyReviews,
  type MyReviewsData,
} from '@/features/review/api/getMyReviews'
import { myReviewQueryKeys } from '@/features/review/queries/myReviewQueryKeys'

export const MY_REVIEWS_PAGE_SIZE = 20

export const useMyReviewsInfiniteQuery = (
  enabled: boolean,
  seed?: ListReturnQuerySeed<InfiniteData<MyReviewsData, number | undefined>>,
) =>
  useInfiniteQuery<
    MyReviewsData,
    Error,
    InfiniteData<MyReviewsData, number | undefined>,
    ReturnType<typeof myReviewQueryKeys.writtenInfinite>,
    number | undefined
  >({
    enabled,
    ...seed,
    queryFn: ({ pageParam }) =>
      getMyReviews({ cursor: pageParam, size: MY_REVIEWS_PAGE_SIZE }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? lastPage.nextCursor : undefined,
    queryKey: myReviewQueryKeys.writtenInfinite(MY_REVIEWS_PAGE_SIZE),
    throwOnError: false,
  })
