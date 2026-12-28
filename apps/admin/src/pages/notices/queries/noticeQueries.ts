import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { noticeApi } from '@/pages/notices/api/noticeApi'

export const noticeKeys = {
  all: ['admin', 'notices'] as const,
  lists: () => [...noticeKeys.all, 'list'] as const,
  list: (page: number) => [...noticeKeys.lists(), page] as const,
  detail: (id: number) => [...noticeKeys.all, 'detail', id] as const,
}

export const noticeListOptions = (page: number) =>
  queryOptions({
    queryKey: noticeKeys.list(page),
    queryFn: ({ signal }) => noticeApi.list(page, signal),
  })

export const noticeDetailOptions = (id: number) =>
  queryOptions({
    queryKey: noticeKeys.detail(id),
    queryFn: ({ signal }) => noticeApi.detail(id, signal),
  })

export const useSaveNoticeMutation = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: number | null
      body: Parameters<typeof noticeApi.save>[1]
    }) => noticeApi.save(id, body),
    onSuccess: (notice) => {
      if (notice.noticeId != null)
        client.setQueryData(noticeKeys.detail(notice.noticeId), notice)
      void client.invalidateQueries({ queryKey: noticeKeys.lists() })
    },
  })
}

export const usePublishNoticeMutation = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      const notice = await noticeApi.publish(id)
      if (notice.noticeId !== id || notice.status !== 'PUBLISHED')
        throw new Error(
          '게시 결과를 확인할 수 없습니다. 공지 상태를 다시 확인해주세요.',
        )
      return notice
    },
    onSuccess: (notice) => {
      if (notice.noticeId != null)
        client.setQueryData(noticeKeys.detail(notice.noticeId), notice)
      void client.invalidateQueries({ queryKey: noticeKeys.lists() })
    },
  })
}

export const useDeleteNoticeMutation = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: noticeApi.delete,
    onSuccess: (_result, id) => {
      client.removeQueries({ queryKey: noticeKeys.detail(id), exact: true })
      void client.invalidateQueries({ queryKey: noticeKeys.lists() })
    },
  })
}

export const useSendNoticePushMutation = () =>
  useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: number
      body: Parameters<typeof noticeApi.sendPush>[1]
    }) => noticeApi.sendPush(id, body),
    retry: false,
    // 202/null은 요청 접수이며 공지 내용·목록·읽음 상태를 바꾸지 않는다.
  })
