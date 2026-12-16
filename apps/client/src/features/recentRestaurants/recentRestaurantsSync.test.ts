import { afterEach, expect, it, vi } from 'vitest'
import {
  deleteAccountRecentRestaurants,
  mergeAccountRecentRestaurants,
} from '@/features/recentRestaurants/api/recentRestaurantsApi'
import {
  deleteRecentRestaurantHistory,
  mergeDeviceRecentRestaurants,
} from '@/features/recentRestaurants/recentRestaurantsSync'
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
  deleteAccountRecentRestaurants: vi.fn(),
}))
afterEach(() => {
  localStorage.clear()
  clearAuthSession()
  vi.resetAllMocks()
})
it('does not merge or remove guest history during a review session', async () => {
  saveRecentRestaurant({ id: 1, name: '스시' })
  startAuthenticatedSession('review-session', 1, true)
  await expect(
    mergeDeviceRecentRestaurants(getAuthSessionVersion()),
  ).resolves.toBe(false)
  expect(mergeAccountRecentRestaurants).not.toHaveBeenCalled()
  expect(getRecentRestaurants()).toHaveLength(1)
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
  await vi.waitFor(() => expect(resolve).toBeTypeOf('function'))
  startAuthenticatedSession('second', 2)
  resolve(null)
  await expect(pending).rejects.toThrow('session changed')
  expect(getRecentRestaurants()).toHaveLength(1)
})

it.each([1, undefined])(
  'does not remerge a deleted history entry (%s) after a failed merge',
  async (id) => {
    saveRecentRestaurant({ id: 1, name: '스시' })
    saveRecentRestaurant({ id: 2, name: '라멘' })
    startAuthenticatedSession('session', 1)
    const session = getAuthSessionVersion()
    vi.mocked(mergeAccountRecentRestaurants).mockRejectedValueOnce(
      new Error('offline'),
    )
    await expect(mergeDeviceRecentRestaurants(session)).rejects.toThrow(
      'offline',
    )
    vi.mocked(deleteAccountRecentRestaurants).mockResolvedValue(null)
    await deleteRecentRestaurantHistory(session, id)
    expect(deleteAccountRecentRestaurants).toHaveBeenCalledWith(id)
    expect(getRecentRestaurants().map((item) => item.id)).toEqual(
      id === undefined ? [] : [2],
    )
    vi.mocked(mergeAccountRecentRestaurants).mockClear().mockResolvedValue(null)
    await mergeDeviceRecentRestaurants(session)
    if (id === undefined)
      expect(mergeAccountRecentRestaurants).not.toHaveBeenCalled()
    else
      expect(mergeAccountRecentRestaurants).toHaveBeenCalledWith(
        [{ restaurantId: 2, viewedAt: expect.any(String) }],
        expect.any(AbortSignal),
      )
  },
)
it('orders an in-flight merge before deletion so a late response cannot resurrect the deleted history', async () => {
  saveRecentRestaurant({ id: 1, name: '스시' })
  startAuthenticatedSession('session', 1)
  const session = getAuthSessionVersion()
  let finish!: (value: null) => void
  vi.mocked(mergeAccountRecentRestaurants).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  vi.mocked(deleteAccountRecentRestaurants).mockResolvedValue(null)
  const merge = mergeDeviceRecentRestaurants(session)
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'))
  const deletion = deleteRecentRestaurantHistory(session, 1)
  expect(deleteAccountRecentRestaurants).not.toHaveBeenCalled()
  finish(null)
  await Promise.all([merge, deletion])
  expect(deleteAccountRecentRestaurants).toHaveBeenCalledWith(1)
  expect(getRecentRestaurants()).toEqual([])
})
it('preserves unmerged device history when deletion fails', async () => {
  saveRecentRestaurant({ id: 1, name: '스시' })
  startAuthenticatedSession('session', 1)
  vi.mocked(deleteAccountRecentRestaurants).mockRejectedValue(
    new Error('offline'),
  )
  await expect(
    deleteRecentRestaurantHistory(getAuthSessionVersion(), 1),
  ).rejects.toThrow('offline')
  expect(getRecentRestaurants()).toHaveLength(1)
})
