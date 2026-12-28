import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { restaurantPhotoQueryKeys } from '@/features/restaurantDetail/queries/restaurantPhotoQueryOptions'
import { useRestaurantPhotos } from '@/features/restaurantDetail/hooks/useRestaurantPhotos'

const { getPage } = vi.hoisted(() => ({ getPage: vi.fn() }))
vi.mock('@/features/restaurantDetail/api/restaurantPhotoSource', () => ({
  getRestaurantPhotoDataSource: () => ({ key: 'test', source: { getPage } }),
}))

const counts = { all: 21, representative: 1, review: 20, menu: 0 }
const photo = (id: string) => ({
  id,
  thumbnailUrl: '/small.png',
  imageUrl: '/large.png',
  width: 800,
  height: 600,
})
let client: QueryClient
const wrapper = ({ children }: PropsWithChildren) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
)

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  getPage.mockReset()
  getPage.mockImplementation(async ({ filter, cursor }) => ({
    photos:
      filter === 'menu'
        ? []
        : cursor
          ? [photo('last')]
          : Array.from({ length: 20 }, (_, i) => photo(String(i))),
    counts,
    nextCursor: filter === 'menu' || cursor ? undefined : 'next',
  }))
})
afterEach(() => {
  cleanup()
  client.clear()
  vi.unstubAllEnvs()
})

describe('useRestaurantPhotos', () => {
  it('appends pages and resets to the first page when changing filters', async () => {
    const { result } = renderHook(() => useRestaurantPhotos(10, true), {
      wrapper,
    })
    await waitFor(() => expect(result.current.photos).toHaveLength(20))
    await act(async () => {
      await result.current.query.fetchNextPage()
    })
    await waitFor(() => expect(result.current.photos).toHaveLength(21))
    act(() => result.current.selectFilter('menu'))
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true))
    expect(result.current.photos).toHaveLength(0)
    expect(result.current.counts?.all).toBe(21)
    act(() => result.current.selectFilter('all'))
    await waitFor(() => expect(result.current.photos).toHaveLength(20))
  })

  it('keeps loaded photos on a next-page failure and permits retry', async () => {
    const { result } = renderHook(
      () => {
        const model = useRestaurantPhotos(10, true)
        // Subscribe during render, as the photo section does for error state.
        return {
          ...model,
          isFetchNextPageError: model.query.isFetchNextPageError,
        }
      },
      { wrapper },
    )
    await waitFor(() => expect(result.current.photos).toHaveLength(20))
    getPage.mockRejectedValue(new Error('next page failed'))
    await act(async () => {
      await result.current.query.fetchNextPage()
    })
    await waitFor(() => expect(result.current.isFetchNextPageError).toBe(true))
    expect(result.current.photos).toHaveLength(20)
    getPage.mockResolvedValue({ photos: [photo('last')], counts })
    await act(async () => {
      await result.current.query.fetchNextPage()
    })
    await waitFor(() => expect(result.current.photos).toHaveLength(21))
    expect(result.current.isFetchNextPageError).toBe(false)
  })

  it('does not duplicate a photo when a mutable next page repeats an existing association', async () => {
    const { result } = renderHook(() => useRestaurantPhotos(10, true), {
      wrapper,
    })
    await waitFor(() => expect(result.current.photos).toHaveLength(20))
    getPage.mockResolvedValueOnce({
      photos: [photo('19'), photo('last')],
      counts,
    })
    await act(async () => {
      await result.current.query.fetchNextPage()
    })
    await waitFor(() => expect(result.current.photos.at(-1)?.id).toBe('last'))
    expect(result.current.photos.map(({ id }) => id)).toHaveLength(21)
    expect(result.current.photos.at(-1)?.id).toBe('last')
  })

  it('resets the filter when the recommended restaurant changes', async () => {
    const { result, rerender } = renderHook(
      ({ id }) => useRestaurantPhotos(id, true),
      { initialProps: { id: 10 }, wrapper },
    )
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true))
    act(() => result.current.selectFilter('review'))
    rerender({ id: 20 })
    expect(result.current.filter).toBe('all')
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true))
    rerender({ id: 10 })
    expect(result.current.filter).toBe('all')
  })

  it('keeps refreshed counts while an inactive gallery still has old pages and on reentry', async () => {
    const { result, rerender } = renderHook(
      ({ active }) => useRestaurantPhotos(10, active),
      { initialProps: { active: true }, wrapper },
    )
    await waitFor(() => expect(result.current.photos).toHaveLength(20))
    rerender({ active: false })
    getPage.mockResolvedValue({
      photos: [],
      counts: { all: 0, representative: 0, menu: 0, review: 0 },
    })
    await act(async () => {
      await client.invalidateQueries({
        queryKey: restaurantPhotoQueryKeys.restaurant(10),
      })
    })
    await waitFor(() => expect(result.current.counts?.all).toBe(0))
    expect(result.current.photos).toHaveLength(20)
    getPage.mockReturnValue(new Promise(() => {}))
    rerender({ active: true })
    expect(result.current.counts?.all).toBe(0)
  })

  it('uses the latest page counts when loading another page after a count refresh', async () => {
    const { result } = renderHook(() => useRestaurantPhotos(10, true), {
      wrapper,
    })
    await waitFor(() => expect(result.current.photos).toHaveLength(20))
    getPage.mockResolvedValue({
      photos: [photo('last')],
      counts: { ...counts, all: 22, review: 21 },
    })
    await act(async () => {
      await result.current.query.fetchNextPage()
    })
    await waitFor(() => expect(result.current.counts?.all).toBe(22))
  })

  it('does not request photos or expose counts for an invalid restaurant id', () => {
    const { result } = renderHook(() => useRestaurantPhotos(0, true), {
      wrapper,
    })
    expect(result.current.enabled).toBe(false)
    expect(result.current.counts).toBeUndefined()
    expect(getPage).not.toHaveBeenCalled()
  })
})
