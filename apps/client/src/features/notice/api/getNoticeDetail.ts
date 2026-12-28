import type { NoticeDetail } from '@/features/notice/types'
import { request } from '@/shared/api/request'

export const getNoticeDetail = async (
  noticeId: number,
  signal?: AbortSignal,
) => {
  const data = await request<NoticeDetail>(
    `/api/v1/notices/${noticeId}`,
    signal ? { signal } : undefined,
  )

  if (!data) {
    throw new Error('Notice detail response data is empty')
  }

  return data
}
