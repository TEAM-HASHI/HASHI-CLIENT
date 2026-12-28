import type { NoticeDetail, NoticeSummary } from '@/features/notice/types'
import { formatNoticeLastUpdatedDate } from '@/features/notice/utils/formatNoticeDate'
import type {
  ServiceNotice,
  ServiceNoticeSummary,
} from '@/pages/notifications/types'

const noticeTypes = {
  NOTICE: 'notice',
  EVENT: 'event',
  UPDATE: 'update',
} as const

export const toServiceNoticeSummary = (
  notice: NoticeSummary,
): ServiceNoticeSummary => ({
  id: notice.noticeId,
  type: noticeTypes[notice.type],
  title: notice.title,
  displayDate: formatNoticeLastUpdatedDate(notice),
  isRead: notice.read,
})
export const toServiceNoticeDetail = (notice: NoticeDetail): ServiceNotice => ({
  id: notice.noticeId,
  type: noticeTypes[notice.type],
  title: notice.title,
  displayDate: formatNoticeLastUpdatedDate(notice),
  isRead: false,
  body: notice.body,
  images: notice.images.map(({ image }) => {
    const source = image?.status === 'READY' ? image.defaultSource : null
    return {
      url: source?.url ?? null,
      width: source?.width ?? 1,
      height: source?.height ?? 1,
    }
  }),
})
