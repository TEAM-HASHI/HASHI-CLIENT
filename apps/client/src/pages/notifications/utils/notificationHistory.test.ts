import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  readNotificationHistory,
  saveNotificationHistory,
} from '@/pages/notifications/utils/notificationHistory'

const snapshot = {
  entryKey: 'entry',
  sessionVersion: 0,
  isMember: true,
  news: { visibleCount: 20 },
  newsScroll: 610,
  noticeScroll: 0,
  noticeVisibleCount: 10,
}
afterEach(() => {
  sessionStorage.clear()
  vi.restoreAllMocks()
})
describe('notification history', () => {
  it('does not persist legacy read IDs with the new server-owned read state', () => {
    const legacy = { ...snapshot, news: { visibleCount: 20, readIds: ['123'] } }
    saveNotificationHistory(legacy)
    expect(
      JSON.parse(sessionStorage.getItem(sessionStorage.key(0)!)!)[0].news,
    ).toEqual({ visibleCount: 20 })
  })
  it('rejects old preview counts that cannot represent full API pages', () => {
    saveNotificationHistory({ ...snapshot, news: { visibleCount: 15 } })
    expect(readNotificationHistory('entry', 0, true)).toBeNull()
  })
  it('keeps separate snapshots for multiple notification history entries', () => {
    saveNotificationHistory(snapshot)
    const another = { ...snapshot, entryKey: 'second', newsScroll: 20 }
    saveNotificationHistory(another)
    expect(readNotificationHistory('entry', 0, true)).toEqual(snapshot)
    expect(readNotificationHistory('second', 0, true)).toEqual(another)
  })
  it('restores only the same entry and auth session', () => {
    saveNotificationHistory(snapshot)
    expect(readNotificationHistory('entry', 0, true)).toEqual(snapshot)
    expect(readNotificationHistory('other', 0, true)).toBeNull()
    expect(readNotificationHistory('entry', 1, true)).toBeNull()
    expect(readNotificationHistory('entry', 0, false)).toBeNull()
  })
  it('ignores malformed or invalid stored state', () => {
    saveNotificationHistory(snapshot)
    const key = sessionStorage.key(0)!
    for (const value of [
      '{',
      'null',
      JSON.stringify([{ ...snapshot, newsScroll: -1 }]),
      JSON.stringify([
        { ...snapshot, news: { visibleCount: -1, readIds: [] } },
      ]),
      JSON.stringify([{ ...snapshot, noticeVisibleCount: -1 }]),
    ]) {
      sessionStorage.setItem(key, value)
      expect(readNotificationHistory('entry', 0, true)).toBeNull()
    }
  })
  it('continues navigation when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => saveNotificationHistory(snapshot)).not.toThrow()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readNotificationHistory('entry', 0, true)).toBeNull()
  })
})
