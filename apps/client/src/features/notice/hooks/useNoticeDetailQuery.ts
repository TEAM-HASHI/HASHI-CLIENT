import { useEffect, useRef } from 'react'
import {
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query'
import { getNoticeDetail } from '@/features/notice/api/getNoticeDetail'
import { noticeQueryKeys } from '@/features/notice/noticeQueryKeys'
import { useNoticeSession } from '@/features/notice/hooks/useNoticeSession'
import type { NoticeListData } from '@/features/notice/types'
import { getAuthSessionVersion } from '@/shared/auth/authSession'

/** GET detail records a read on the server. Only selected details may use this hook. */
export const useNoticeDetailQuery = (noticeId: number | null) => {
  const { version, isAuthenticated } = useNoticeSession()
  const client = useQueryClient()
  const synchronized = useRef('')
  const query = useQuery({
    queryKey: noticeQueryKeys.detail(noticeId, version),
    queryFn: ({ signal }) => getNoticeDetail(noticeId!, signal),
    enabled: noticeId !== null,
    staleTime: 0,
    refetchOnMount: 'always',
    throwOnError: false,
  })
  useEffect(() => {
    const updateKey = `${version}:${noticeId}:${query.dataUpdatedAt}`
    if (
      noticeId === null ||
      !isAuthenticated ||
      !query.isSuccess ||
      query.isFetching ||
      !query.isFetchedAfterMount ||
      getAuthSessionVersion() !== version ||
      synchronized.current === updateKey
    )
      return
    synchronized.current = updateKey
    const key = noticeQueryKeys.infiniteList(version)
    // A list response captured before the detail read must not overwrite read=true.
    void client.cancelQueries({ queryKey: key, exact: true }).then(() => {
      if (getAuthSessionVersion() !== version) return
      client.setQueryData<InfiniteData<NoticeListData>>(key, (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                notices: page.notices.map((notice) =>
                  notice.noticeId === noticeId
                    ? { ...notice, read: true }
                    : notice,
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
    })
  }, [
    client,
    isAuthenticated,
    noticeId,
    query.dataUpdatedAt,
    query.isFetchedAfterMount,
    query.isFetching,
    query.isSuccess,
    version,
  ])
  return query
}
