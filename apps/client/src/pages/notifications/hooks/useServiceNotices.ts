import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { useNoticeInfiniteQuery } from '@/features/notice/hooks/useNoticeInfiniteQuery'
import { useNoticeDetailQuery } from '@/features/notice/hooks/useNoticeDetailQuery'
import { useNoticeSession } from '@/features/notice/hooks/useNoticeSession'
import { noticeQueryKeys } from '@/features/notice/noticeQueryKeys'
import type { NoticeListData } from '@/features/notice/types'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { checkIsNotFoundError } from '@/shared/api/apiError'
import {
  toServiceNoticeDetail,
  toServiceNoticeSummary,
} from '@/pages/notifications/utils/serviceNotices'

export const useServiceNotices = (
  enabled: boolean,
  noticeParam: string | null,
  initialPageCount: number,
) => {
  const parsedId = Number(noticeParam)
  const noticeId =
    noticeParam !== null && Number.isSafeInteger(parsedId) && parsedId > 0
      ? parsedId
      : null
  const isDetail = noticeParam !== null
  const list = useNoticeInfiniteQuery(enabled && !isDetail)
  const detail = useNoticeDetailQuery(isDetail ? noticeId : null)
  const client = useQueryClient()
  const { version } = useNoticeSession()
  const [visiblePageCount, setVisiblePageCount] = useState(initialPageCount)
  const requestingNext = useRef(false)
  const pages = list.data?.pages ?? []
  const { fetchNextPage, isFetchNextPageError } = list
  const canFetchNext = list.hasNextPage && !list.isFetching

  const loadMore = async () => {
    if (!enabled || isDetail || list.isFetching || requestingNext.current)
      return
    if (visiblePageCount < pages.length) {
      setVisiblePageCount((count) => count + 1)
      return
    }
    if (!list.hasNextPage) return
    const extendsVisiblePages = visiblePageCount <= pages.length
    requestingNext.current = true
    try {
      const result = await list.fetchNextPage({ cancelRefetch: false })
      if (!result.isFetchNextPageError && extendsVisiblePages)
        setVisiblePageCount((count) => count + 1)
    } finally {
      requestingNext.current = false
    }
  }

  // Reload sequential cursors before restoring a list whose query cache expired.
  useEffect(() => {
    if (
      !enabled ||
      isDetail ||
      isFetchNextPageError ||
      !canFetchNext ||
      requestingNext.current ||
      pages.length >= visiblePageCount
    )
      return
    requestingNext.current = true
    void fetchNextPage({ cancelRefetch: false }).finally(() => {
      requestingNext.current = false
    })
  }, [
    canFetchNext,
    enabled,
    isDetail,
    fetchNextPage,
    isFetchNextPageError,
    pages.length,
    visiblePageCount,
  ])

  const removeUnavailable = useCallback(async () => {
    const key = noticeQueryKeys.infiniteList(version)
    await client.cancelQueries({ queryKey: key, exact: true })
    if (getAuthSessionVersion() !== version) return
    if (noticeId !== null)
      client.setQueryData<InfiniteData<NoticeListData>>(key, (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                notices: page.notices.filter(
                  (notice) => notice.noticeId !== noticeId,
                ),
              })),
            }
          : undefined,
      )
    void client.invalidateQueries({
      queryKey: key,
      exact: true,
      refetchType: 'none',
    })
  }, [client, noticeId, version])

  const seen = new Set<number>()
  const notices = pages
    .slice(0, visiblePageCount)
    .flatMap((page) => page.notices)
    .filter((notice) => {
      if (seen.has(notice.noticeId)) return false
      seen.add(notice.noticeId)
      return true
    })
    .map(toServiceNoticeSummary)

  return {
    notices,
    selectedNotice: detail.data
      ? toServiceNoticeDetail(detail.data)
      : undefined,
    isDetail,
    isUnavailable:
      isDetail &&
      (noticeId === null ||
        (detail.isFetchedAfterMount &&
          !detail.isFetching &&
          checkIsNotFoundError(detail.error))),
    isLoading: isDetail
      ? detail.isPending || (detail.isFetching && detail.isError)
      : list.isPending,
    isError: isDetail
      ? detail.isError && !detail.isFetching
      : list.isError && notices.length === 0,
    isNextError: list.isFetchNextPageError || list.isRefetchError,
    isFetching: list.isFetching,
    isRestoring:
      !isDetail &&
      (list.isFetching ||
        (pages.length < visiblePageCount && !!list.hasNextPage)),
    hasNext: visiblePageCount < pages.length || !!list.hasNextPage,
    pageCount:
      list.isPending || list.hasNextPage || list.isFetchNextPageError
        ? visiblePageCount
        : Math.min(visiblePageCount, pages.length || initialPageCount),
    loadMore,
    retry: () => {
      if (isDetail) void detail.refetch()
      else if (list.isFetchNextPageError) void loadMore()
      else void list.refetch()
    },
    removeUnavailable,
    refetchDetail: detail.refetch,
  }
}
