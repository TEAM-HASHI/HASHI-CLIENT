import type { ListReturnQuerySeed } from '@/shared/hooks/useListReturnRestoration'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { useCollectionSessionVersion } from '@/features/collection/hooks/useCollectionSessionVersion'
import { runWithCollectionSession } from '@/features/collection/utils/collectionSession'

import {
  type InfiniteData,
  infiniteQueryOptions,
  useInfiniteQuery,
} from '@tanstack/react-query'

import type { CollectionsListFiltersTypes } from '@/features/collection/api/collectionApiTypes'
import { getCollections } from '@/features/collection/api/getCollections'
import { collectionQueryKeys } from '@/features/collection/queries/collectionQueryKeys'

type CollectionsPage = Awaited<ReturnType<typeof getCollections>>

export const collectionsInfiniteQueryOptions = (
  params: CollectionsListFiltersTypes | null,
  sessionVersion = getAuthSessionVersion(),
) =>
  infiniteQueryOptions<
    CollectionsPage,
    Error,
    InfiniteData<CollectionsPage, number | null>,
    ReturnType<typeof collectionQueryKeys.infiniteList>,
    number | null
  >({
    queryKey: collectionQueryKeys.infiniteList(params, sessionVersion),
    queryFn: ({ pageParam, signal }) => {
      if (params === null)
        throw new Error('Collection list parameters are disabled')
      return runWithCollectionSession(sessionVersion, () =>
        getCollections(
          { ...params, ...(pageParam !== null && { cursor: pageParam }) },
          signal,
        ),
      )
    },
    initialPageParam: null as number | null,
    getNextPageParam: (lastPage) =>
      lastPage.hasNext ? (lastPage.nextCursor ?? undefined) : undefined,
    enabled: params !== null,
    throwOnError: false,
  })

// The consumer must pass null until the authenticated user context is ready.
export const useCollectionsInfiniteQuery = (
  params: CollectionsListFiltersTypes | null,
  seed?: ListReturnQuerySeed<InfiniteData<CollectionsPage, number | null>>,
) => {
  const sessionVersion = useCollectionSessionVersion()
  return useInfiniteQuery({
    ...collectionsInfiniteQueryOptions(params, sessionVersion),
    ...seed,
  })
}
