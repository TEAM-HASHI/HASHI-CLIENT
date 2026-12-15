export const NOTICE_TYPE_OPTIONS = [
  { value: 'NOTICE', label: '공지' },
  { value: 'EVENT', label: '이벤트' },
  { value: 'UPDATE', label: '업데이트' },
] as const

export type NoticeType = (typeof NOTICE_TYPE_OPTIONS)[number]['value']

export const isNoticeType = (value: unknown): value is NoticeType =>
  NOTICE_TYPE_OPTIONS.some((option) => option.value === value)

export const getNoticeTypeLabel = (value: unknown) =>
  value == null
    ? '공지'
    : (NOTICE_TYPE_OPTIONS.find((option) => option.value === value)?.label ??
      '알 수 없는 유형')
