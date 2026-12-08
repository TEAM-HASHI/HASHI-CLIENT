import { mergeAccountRecentRestaurants } from '@/features/recentRestaurants/api/recentRestaurantsApi'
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

export const mergeDeviceRecentRestaurants = async (
  session: number,
): Promise<boolean> => {
  assertRecentRestaurantSession(session)
  if (completedSession === session) return Promise.resolve(false)
  if (pending?.session === session) return pending.promise
  const visits = getRecentRestaurants()
  if (!visits.length) {
    completedSession = session
    return Promise.resolve(false)
  }
  const controller = new AbortController()
  const unsubscribe = subscribeAuthSession(() => {
    if (session !== getAuthSessionVersion()) controller.abort()
  })
  const promise = mergeAccountRecentRestaurants(
    visits.map(({ id, viewedAt }) => ({
      restaurantId: id,
      ...(viewedAt && { viewedAt }),
    })),
    controller.signal,
  )
    .then(() => {
      assertRecentRestaurantSession(session)
      removeMergedRecentRestaurants(visits)
      completedSession = session
      return true
    })
    .finally(() => {
      unsubscribe()
      if (pending?.promise === promise) pending = undefined
    })
  pending = { session, promise }
  return promise
}
