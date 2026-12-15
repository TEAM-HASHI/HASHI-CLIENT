import type { NoticeListData } from '@/features/notice/types'
import { request } from '@/shared/api/request'

interface GetNoticesParams {
  cursor: string | null
}

export const getNotices = async (
  { cursor }: GetNoticesParams,
  signal?: AbortSignal,
) => {
  const data = await request<NoticeListData>('/api/v1/notices', {
    searchParams: cursor === null ? {} : { cursor },
    ...(signal ? { signal } : {}),
  })

  if (!data) throw new Error('Notice list response data is empty')
  if (
    !Array.isArray(data.notices) ||
    typeof data.hasNext !== 'boolean' ||
    (data.nextCursor !== null && typeof data.nextCursor !== 'string') ||
    (data.hasNext && !data.nextCursor)
  )
    throw new Error('Invalid notice pagination response')
  return data
}
