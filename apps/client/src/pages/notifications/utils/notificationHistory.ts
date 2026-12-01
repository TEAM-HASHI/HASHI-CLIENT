export interface NotificationNewsSnapshot {
  visibleCount: number
  readIds: string[]
}

export interface NotificationHistory {
  entryKey: string
  sessionVersion: number
  isMember: boolean
  news: NotificationNewsSnapshot
  newsScroll: number
  noticeScroll: number
  noticeVisibleCount: number
  noticeReadIds: number[]
  removedNoticeIds: number[]
}

const STORAGE_KEY = 'hashi:notification-publishing-history'
const isCount = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 10 &&
  value <= 10000
const isScroll = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
const isIds = (value: unknown): value is number[] =>
  Array.isArray(value) &&
  value.every((id) => Number.isSafeInteger(id) && id > 0)

/** 목 표시 상태만 보관한다. 원본 알림·인증 정보는 저장하지 않는다. */
export const saveNotificationHistory = (snapshot: NotificationHistory) => {
  try {
    let saved: unknown
    try {
      saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]')
    } catch {
      saved = []
    }
    const entries = Array.isArray(saved)
      ? saved.filter(
          (entry) =>
            entry?.entryKey !== snapshot.entryKey &&
            entry?.sessionVersion === snapshot.sessionVersion &&
            entry?.isMember === snapshot.isMember,
        )
      : []
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([...entries.slice(-19), snapshot]),
    )
  } catch {
    // 저장소가 막혀도 화면 이동은 계속한다.
  }
}

export const readNotificationHistory = (
  entryKey: string,
  sessionVersion: number,
  isMember: boolean,
): NotificationHistory | null => {
  try {
    const saved: unknown = JSON.parse(
      sessionStorage.getItem(STORAGE_KEY) ?? '[]',
    )
    if (!Array.isArray(saved)) return null
    const value = saved.find((entry) => entry?.entryKey === entryKey)
    if (
      value?.entryKey !== entryKey ||
      value.sessionVersion !== sessionVersion ||
      value.isMember !== isMember ||
      !isCount(value.news?.visibleCount) ||
      !Array.isArray(value.news?.readIds) ||
      !value.news.readIds.every((id: unknown) => typeof id === 'string') ||
      !isScroll(value.newsScroll) ||
      !isScroll(value.noticeScroll) ||
      !isCount(value.noticeVisibleCount) ||
      !isIds(value.noticeReadIds) ||
      !isIds(value.removedNoticeIds)
    )
      return null
    return value as NotificationHistory
  } catch {
    return null
  }
}
