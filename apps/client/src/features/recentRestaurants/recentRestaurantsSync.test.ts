import { afterEach, expect, it, vi } from 'vitest'
import { mergeAccountRecentRestaurants } from '@/features/recentRestaurants/api/recentRestaurantsApi'
import { mergeDeviceRecentRestaurants } from '@/features/recentRestaurants/recentRestaurantsSync'
import {
  saveRecentRestaurant,
  getRecentRestaurants,
} from '@/features/recentRestaurants/recentRestaurants'
import {
  startAuthenticatedSession,
  clearAuthSession,
  getAuthSessionVersion,
} from '@/shared/auth/authSession'
vi.mock('@/features/recentRestaurants/api/recentRestaurantsApi', () => ({
  mergeAccountRecentRestaurants: vi.fn(),
}))
afterEach(() => {
  localStorage.clear()
  clearAuthSession()
  vi.resetAllMocks()
})
it('keeps device history after failure and only removes sent visits after successful retry', async () => {
  saveRecentRestaurant({ id: 1, name: '스시' })
  startAuthenticatedSession('session', 1)
  const version = getAuthSessionVersion()
  vi.mocked(mergeAccountRecentRestaurants)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(null)
  await expect(mergeDeviceRecentRestaurants(version)).rejects.toThrow('offline')
  expect(getRecentRestaurants()).toHaveLength(1)
  await mergeDeviceRecentRestaurants(version)
  expect(getRecentRestaurants()).toEqual([])
  expect(mergeAccountRecentRestaurants).toHaveBeenCalledTimes(2)
})
it('deduplicates concurrent login/query merge requests', async () => {
  saveRecentRestaurant({ id: 2, name: '라멘' })
  startAuthenticatedSession('session', 2)
  vi.mocked(mergeAccountRecentRestaurants).mockResolvedValue(null)
  await Promise.all([
    mergeDeviceRecentRestaurants(getAuthSessionVersion()),
    mergeDeviceRecentRestaurants(getAuthSessionVersion()),
  ])
  expect(mergeAccountRecentRestaurants).toHaveBeenCalledTimes(1)
})
it('does not clear device history on a previous account response', async () => {
  saveRecentRestaurant({ id: 3, name: '식당' })
  startAuthenticatedSession('first', 1)
  let resolve!: (value: null) => void
  vi.mocked(mergeAccountRecentRestaurants).mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done
      }),
  )
  const pending = mergeDeviceRecentRestaurants(getAuthSessionVersion())
  startAuthenticatedSession('second', 2)
  resolve(null)
  await expect(pending).rejects.toThrow('session changed')
  expect(getRecentRestaurants()).toHaveLength(1)
})
