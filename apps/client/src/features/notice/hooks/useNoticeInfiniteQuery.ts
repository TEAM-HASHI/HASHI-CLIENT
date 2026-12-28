import { useInfiniteQuery } from '@tanstack/react-query'
import { getNotices } from '@/features/notice/api/getNotices'
import { noticeQueryKeys } from '@/features/notice/noticeQueryKeys'
import { useNoticeSession } from '@/features/notice/hooks/useNoticeSession'

export const useNoticeInfiniteQuery = (enabled = true) => {
  const { version } = useNoticeSession()
  return useInfiniteQuery({
    queryKey: noticeQueryKeys.infiniteList(version),
    queryFn: ({ pageParam, signal }) =>
      getNotices({ cursor: pageParam }, signal),
    initialPageParam: null as string | null,
    enabled,
    throwOnError: false,
    getNextPageParam: (lastPage, _pages, _pageParam, pageParams) =>
      lastPage.hasNext && !pageParams.includes(lastPage.nextCursor)
        ? (lastPage.nextCursor ?? undefined)
        : undefined,
  })
}
