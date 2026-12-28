import { afterEach, expect, it, vi } from 'vitest'
import {
  getRecentRestaurants,
  saveRecentRestaurant,
  removeRecentRestaurants,
  removeMergedRecentRestaurants,
} from '@/features/recentRestaurants/recentRestaurants'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

it('caps history at ten, moves a revisited restaurant first, and preserves other entries on removal', () => {
  for (let id = 1; id <= 11; id++)
    saveRecentRestaurant({ id, name: `식당 ${id}` })
  saveRecentRestaurant({ id: 5, name: '변경된 이름' })
  expect(getRecentRestaurants().map(({ id }) => id)).toEqual([
    5, 11, 10, 9, 8, 7, 6, 4, 3, 2,
  ])
  expect(getRecentRestaurants()[0].name).toBe('변경된 이름')
  removeRecentRestaurants([5, 10])
  expect(getRecentRestaurants().map(({ id }) => id)).toEqual([
    11, 9, 8, 7, 6, 4, 3, 2,
  ])
})

it('ignores malformed stored values and does not throw when storage is unavailable', () => {
  localStorage.setItem('hashi:search:recent-restaurants', '{broken')
  expect(getRecentRestaurants()).toEqual([])
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  expect(() => saveRecentRestaurant({ id: 1, name: '식당' })).not.toThrow()
  expect(() => removeRecentRestaurants([1])).not.toThrow()
  expect(getRecentRestaurants()).toEqual([])
})

it('records viewing time and only clears unchanged device visits after a successful merge', () => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date('2026-12-08T00:00:00Z'))
    saveRecentRestaurant({ id: 1, name: '식당' })
    const sent = getRecentRestaurants()
    expect(sent[0].viewedAt).toBe('2026-12-08T00:00:00.000Z')
    vi.setSystemTime(new Date('2026-12-08T00:01:00Z'))
    saveRecentRestaurant({ id: 1, name: '식당' })
    removeMergedRecentRestaurants(sent)
    expect(getRecentRestaurants()).toHaveLength(1)
    removeMergedRecentRestaurants(getRecentRestaurants())
    expect(getRecentRestaurants()).toEqual([])
  } finally {
    vi.useRealTimers()
  }
})
