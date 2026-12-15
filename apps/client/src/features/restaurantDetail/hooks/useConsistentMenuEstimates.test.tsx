import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
  InfiniteQueryObserver,
} from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { restaurantDetailQueryKeys as keys } from '@/features/restaurantDetail/queries/restaurantDetailQueryKeys'
import { useConsistentMenuEstimates } from '@/features/restaurantDetail/hooks/useConsistentMenuEstimates'

afterEach(cleanup)

const estimate = (rate: number, date = '2026-12-14') => ({
  amount: rate * 10,
  appliedDate: date,
  quotedDate: date,
  krwPer100Jpy: rate,
})
const menu = (rate: number, date?: string) => ({
  menuId: 1,
  name: '라멘',
  wonEstimate: estimate(rate, date),
})
const setup = (client: QueryClient) =>
  renderHook(() => useConsistentMenuEstimates(1), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })

it.each([
  ['2026-12-15', 950],
  ['2026-12-14', 960],
])(
  'hides old estimates and refreshes loaded pages when a later page changes the quote (%s, %s)',
  async (date, rate) => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const listKey = keys.menus(1, 10)
    const refetch = vi.fn(
      async ({ pageParam }: { pageParam: number | undefined }) => ({
        menus: [menu(rate, date)],
        hasNext: pageParam === undefined,
        nextCursor: 1,
      }),
    )
    client.setQueryData(listKey, {
      pages: [{ menus: [menu(950)] }, { menus: [menu(rate, date)] }],
      pageParams: [undefined, 1],
    })
    const observer = new InfiniteQueryObserver(client, {
      queryKey: listKey,
      queryFn: refetch,
      staleTime: Infinity,
      initialPageParam: undefined as number | undefined,
      getNextPageParam: (_last, pages) => (pages.length < 2 ? 1 : undefined),
    })
    const unsubscribe = observer.subscribe(() => {})
    const { result } = setup(client)
    expect(
      result
        .current([menu(950), menu(rate, date)])
        .map((m) => m.wonEstimate?.amount),
    ).toEqual([undefined, rate * 10])
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(2))
    await waitFor(() =>
      expect(result.current([menu(rate, date)])[0].wonEstimate?.amount).toBe(
        rate * 10,
      ),
    )
    unsubscribe()
    client.clear()
  },
)

it('uses the latest detail quote for an older cached list and keeps the original price', async () => {
  const client = new QueryClient()
  client.setQueryData(
    keys.menus(1, 10),
    { pages: [{ menus: [menu(950)] }], pageParams: [undefined] },
    { updatedAt: 1 },
  )
  client.setQueryData(keys.menu(1, 1), menu(960), { updatedAt: 2 })
  const { result } = setup(client)
  expect(result.current([{ ...menu(950), price: 1000 }])[0]).toMatchObject({
    price: 1000,
    wonEstimate: undefined,
  })
  await waitFor(() =>
    expect(client.getQueryState(keys.menus(1, 10))?.isInvalidated).toBe(true),
  )
  expect(result.current([menu(960)])[0].wonEstimate?.amount).toBe(9600)
  client.clear()
})

it('does not mix unknown quote metadata or another restaurant into the current quote', () => {
  const client = new QueryClient()
  client.setQueryData(keys.menu(1, 1), menu(950))
  client.setQueryData(keys.menu(2, 1), menu(990))
  const { result } = setup(client)
  expect(result.current([menu(950)])[0].wonEstimate?.amount).toBe(9500)
  expect(
    result.current([{ menuId: 2, wonEstimate: { amount: 8000 } }])[0]
      .wonEstimate,
  ).toBeUndefined()
  expect(
    result.current([{ menuId: 3, wonEstimate: undefined }])[0].wonEstimate,
  ).toBeUndefined()
  client.clear()
})

it('reacts when a cached detail is corrected on the same date', async () => {
  const client = new QueryClient()
  client.setQueryData(keys.menu(1, 1), menu(950), { updatedAt: 1 })
  const { result } = setup(client)
  act(() => {
    client.setQueryData(keys.menu(1, 1), menu(960), { updatedAt: 2 })
  })
  await waitFor(() =>
    expect(result.current([menu(950)])[0].wonEstimate).toBeUndefined(),
  )
  expect(result.current([menu(960)])[0].wonEstimate?.amount).toBe(9600)
  client.clear()
})

it('keeps stale estimates hidden after refresh failure without continuously retrying', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const key = keys.menu(1, 1)
  client.setQueryData(key, menu(950), { updatedAt: 1 })
  client.setQueryData(keys.menu(1, 2), menu(960), { updatedAt: 2 })
  const refetch = vi.fn(async () => {
    throw new Error('offline')
  })
  const observer = new QueryObserver(client, {
    queryKey: key,
    queryFn: refetch,
    staleTime: Infinity,
  })
  const unsubscribe = observer.subscribe(() => {})
  const { result, rerender } = setup(client)
  await waitFor(() => expect(client.getQueryState(key)?.status).toBe('error'))
  rerender()
  expect(result.current([menu(950)])[0].wonEstimate).toBeUndefined()
  expect(refetch).toHaveBeenCalledTimes(1)
  unsubscribe()
  client.clear()
})
