import {
  deleteAccountRecentRestaurants,
  mergeAccountRecentRestaurants,
} from '@/features/recentRestaurants/api/recentRestaurantsApi'
import {
  getRecentRestaurants,
  removeMergedRecentRestaurants,
} from '@/features/recentRestaurants/recentRestaurants'
import {
  getAuthSessionVersion,
  getAuthSessionStatus,
  subscribeAuthSession,
} from '@/shared/auth/authSession'

let completedSession: number | undefined
let pending: { session: number; promise: Promise<boolean> } | undefined
export const assertRecentRestaurantSession = (session: number) => {
  if (
    session !== getAuthSessionVersion() ||
    getAuthSessionStatus() !== 'authenticated'
  )
    throw new DOMException('Recent restaurant session changed', 'AbortError')
}

// Keep merge writes ahead of deletion so an older merge cannot restore deleted visits.
let writes: { session: number; promise: Promise<unknown> } | undefined
const enqueueHistoryWrite = <T>(session: number, action: () => Promise<T>) => {
  const previous =
    writes?.session === session ? writes.promise : Promise.resolve()
  const promise = previous
    .catch(() => undefined)
    .then(() => {
      assertRecentRestaurantSession(session)
      return action()
    })
  writes = { session, promise }
  void promise
    .finally(() => {
      if (writes?.promise === promise) writes = undefined
    })
    .catch(() => undefined)
  return promise
}

export const mergeDeviceRecentRestaurants = async (
  session: number,
): Promise<boolean> => {
  assertRecentRestaurantSession(session)
  if (completedSession === session) return false
  if (pending?.session === session) return pending.promise
  const promise = enqueueHistoryWrite(session, async () => {
    const visits = getRecentRestaurants()
    if (!visits.length) {
      completedSession = session
      return false
    }
    const controller = new AbortController()
    const unsubscribe = subscribeAuthSession(() => {
      if (session !== getAuthSessionVersion()) controller.abort()
    })
    try {
      await mergeAccountRecentRestaurants(
        visits.map(({ id, viewedAt }) => ({
          restaurantId: id,
          ...(viewedAt && { viewedAt }),
        })),
        controller.signal,
      )
      assertRecentRestaurantSession(session)
      removeMergedRecentRestaurants(visits)
      completedSession = session
      return true
    } finally {
      unsubscribe()
    }
  }).finally(() => {
    if (pending?.promise === promise) pending = undefined
  })
  pending = { session, promise }
  return promise
}

export const deleteRecentRestaurantHistory = (session: number, id?: number) =>
  enqueueHistoryWrite(session, async () => {
    const visits = getRecentRestaurants().filter(
      (item) => id === undefined || item.id === id,
    )
    await deleteAccountRecentRestaurants(id)
    assertRecentRestaurantSession(session)
    removeMergedRecentRestaurants(visits)
  })
