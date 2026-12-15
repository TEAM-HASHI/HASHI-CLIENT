import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { RestaurantMenuResponse } from '@/features/restaurantDetail/api/getRestaurantMenus'
import type { RestaurantMenuListData } from '@/features/restaurantDetail/api/getRestaurantMenus'
import { restaurantDetailQueryKeys } from '@/features/restaurantDetail/queries/restaurantDetailQueryKeys'

type Menu = RestaurantMenuResponse
type Snapshot = {
  hash: string
  updatedAt: number
  fetching: boolean
  rates: (string | null)[]
}

const rateKey = (estimate: Menu['wonEstimate']) => {
  if (
    !estimate ||
    !estimate.appliedDate ||
    !estimate.quotedDate ||
    !Number.isFinite(estimate.krwPer100Jpy) ||
    (estimate.krwPer100Jpy ?? 0) <= 0
  )
    return null
  return JSON.stringify([
    estimate.appliedDate,
    estimate.quotedDate,
    estimate.krwPer100Jpy,
  ])
}

const readMenus = (data: unknown): Menu[] => {
  if (!data || typeof data !== 'object') return []
  if ('pages' in data && Array.isArray(data.pages)) {
    return (data.pages as RestaurantMenuListData[]).flatMap(
      (page) => page.menus,
    )
  }
  return [data as Menu]
}

export const useConsistentMenuEstimates = (restaurantId: number) => {
  const client = useQueryClient()
  const cache = client.getQueryCache()
  const getSnapshot = useCallback(
    () =>
      JSON.stringify(
        cache
          .findAll({
            queryKey: restaurantDetailQueryKeys.menuPrices(restaurantId),
          })
          .map((query) => ({
            hash: query.queryHash,
            updatedAt: query.state.dataUpdatedAt,
            fetching: query.state.fetchStatus !== 'idle',
            rates: readMenus(query.state.data)
              .filter((menu) => menu.wonEstimate != null)
              .map((menu) => rateKey(menu.wonEstimate)),
          })),
      ),
    [cache, restaurantId],
  )
  const subscribe = useCallback(
    (notify: () => void) =>
      cache.subscribe((event) => {
        if (event.type === 'updated' || event.type === 'removed') {
          // Queries can populate their cache while another component renders.
          queueMicrotask(notify)
        }
      }),
    [cache],
  )
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const entries = useMemo(() => JSON.parse(snapshot) as Snapshot[], [snapshot])
  const newest = entries
    .filter((entry) => entry.rates.some(Boolean))
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]
  // A newly appended page is the last quote in an infinite-query response.
  const currentRate = newest?.rates.filter(Boolean).at(-1) ?? null
  const inconsistent = entries
    .filter((entry) => entry.rates.some((rate) => rate !== currentRate))
    .map((entry) => entry.hash)
  const refreshKey = JSON.stringify([restaurantId, currentRate])
  const attemptedRefreshes = useRef(new Set<string>())

  useEffect(() => {
    if (!inconsistent.length) {
      attemptedRefreshes.current.clear()
      return
    }
    const refreshable = entries
      .filter((entry) => !entry.fetching && inconsistent.includes(entry.hash))
      .map((entry) => entry.hash)
      .filter((hash) => !attemptedRefreshes.current.has(refreshKey + hash))
    if (!refreshable.length) return
    refreshable.forEach((hash) =>
      attemptedRefreshes.current.add(refreshKey + hash),
    )
    // Keep original prices visible while refreshing every affected menu cache.
    void client.invalidateQueries(
      {
        predicate: (query) => refreshable.includes(query.queryHash),
      },
      { cancelRefetch: false },
    )
  }, [client, entries, inconsistent, refreshKey])

  return useCallback(
    <T extends Menu>(menus: T[]): T[] =>
      menus.map((menu) =>
        currentRate && rateKey(menu.wonEstimate) === currentRate
          ? menu
          : { ...menu, wonEstimate: undefined },
      ),
    [currentRate],
  )
}
