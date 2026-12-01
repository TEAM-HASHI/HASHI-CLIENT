import { type InfiniteData, useInfiniteQuery } from '@tanstack/react-query'

import {
  getVisitedReservations,
  type VisitedReservationFilters,
  type VisitedReservationListData,
} from '@/features/review/api/getVisitedReservations'
import { visitedReservationQueryKeys } from '@/features/review/queries/visitedReservationQueryKeys'
import type { ListReturnQuerySeed } from '@/shared/hooks/useListReturnRestoration'

export const useVisitedReservationsInfiniteQuery = (
  params: VisitedReservationFilters,
  enabled: boolean,
  seed?: ListReturnQuerySeed<
    InfiniteData<VisitedReservationListData, number | undefined>
  >,
) =>
  useInfiniteQuery<
    VisitedReservationListData,
    Error,
    InfiniteData<VisitedReservationListData, number | undefined>,
    ReturnType<typeof visitedReservationQueryKeys.infiniteList>,
    number | undefined
  >({
    enabled,
    ...seed,
    queryFn: ({ pageParam }) =>
      getVisitedReservations({ ...params, cursor: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? lastPage.nextCursor : undefined,
    queryKey: visitedReservationQueryKeys.infiniteList(params),
    throwOnError: false,
  })
