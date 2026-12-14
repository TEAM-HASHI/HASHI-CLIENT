import type { components, paths } from '@/shared/api/generated/notice-openapi'
import { request } from '@/shared/api/request'

import type { NoticeType } from '@/pages/notices/noticeTypes'

// 서버 develop의 공지 유형 계약을 API 경계에서 보완한다.
// 기존 notice-openapi 생성본에는 type 필드가 없어 다음 계약 재생성 때 통합한다.
export type AdminNotice = components['schemas']['AdminNoticeResponse'] & {
  type?: NoticeType | null
}
export type NoticeList = Omit<
  components['schemas']['AdminNoticeListResponse'],
  'notices'
> & {
  notices?: (components['schemas']['AdminNoticeSummaryResponse'] & {
    type?: NoticeType | null
  })[]
}
export type SaveNotice =
  paths['/api/v1/admin/notices']['post']['requestBody']['content']['application/json'] & {
    type: NoticeType
  }

// 서버 #377 SendNoticePushRequest. schema 재생성 시 생성 타입으로 통합한다.
export interface SendNoticePushBody {
  body: string
  advertising: boolean
}

const endpoint = '/api/v1/admin/notices'

export const noticeApi = {
  list: (page: number, signal?: AbortSignal) =>
    request<NoticeList>(endpoint, { searchParams: { page, size: 20 }, signal }),
  detail: (id: number, signal?: AbortSignal) =>
    request<AdminNotice>(`${endpoint}/${id}`, { signal }),
  save: (id: number | null, body: SaveNotice) =>
    request<AdminNotice>(id === null ? endpoint : `${endpoint}/${id}`, {
      method: id === null ? 'post' : 'put',
      json: body,
    }),
  publish: (id: number) =>
    request<AdminNotice>(`${endpoint}/${id}/publication`, { method: 'post' }),
  sendPush: (id: number, body: SendNoticePushBody) =>
    request<null>(`${endpoint}/${id}/push`, { method: 'post', json: body }),
  delete: (id: number) =>
    request<null>(`${endpoint}/${id}`, { method: 'delete' }),
}
