import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  createListReturnStore,
  useListReturnRestoration,
} from '@/shared/hooks/useListReturnRestoration'

const pages = { pages: ['first page', 'second page'] }
type ListData = typeof pages
afterEach(cleanup)
const defaultQuery = {
  data: pages,
  dataUpdatedAt: 123,
  fetchNextPage: async () => undefined,
  hasNextPage: false,
  isError: false,
  isFetching: false,
}

const List = ({
  locationKey,
  ready,
  store,
  target,
  query = defaultQuery,
}: {
  locationKey: string
  ready: boolean
  store: ReturnType<typeof createListReturnStore<ListData>>
  target?: 'page'
  query?: typeof defaultQuery
}) => {
  const horizontalRef = useRef<HTMLDivElement>(null)
  const { capture, scrollRef } = useListReturnRestoration({
    locationKey,
    ready,
    store,
    target,
    query,
    horizontalRef: target === 'page' ? horizontalRef : undefined,
  })

  return (
    <div ref={scrollRef} data-testid="list">
      <div ref={horizontalRef} data-testid="chips" />
      <button onClick={() => capture()} type="button">
        상세 보기
      </button>
    </div>
  )
}

describe('useListReturnRestoration', () => {
  it('restores only the matching history entry after its list is ready', () => {
    const store = createListReturnStore<ListData>()
    const firstVisit = render(
      <List locationKey="list-entry" ready store={store} />,
    )
    screen.getByTestId('list').scrollTop = 280
    fireEvent.click(screen.getByRole('button', { name: '상세 보기' }))
    firstVisit.unmount()

    expect(store.querySeed('list-entry')).toEqual({
      initialData: pages,
      initialDataUpdatedAt: 123,
    })

    const returnVisit = render(
      <List locationKey="other-entry" ready store={store} />,
    )
    expect(screen.getByTestId('list').scrollTop).toBe(0)
    returnVisit.rerender(
      <List locationKey="list-entry" ready={false} store={store} />,
    )
    expect(screen.getByTestId('list').scrollTop).toBe(0)
    returnVisit.rerender(<List locationKey="list-entry" ready store={store} />)

    expect(screen.getByTestId('list').scrollTop).toBe(280)
    screen.getByTestId('list').scrollTop = 600
    fireEvent.scroll(screen.getByTestId('list'))
    returnVisit.unmount()
    expect(store.querySeed('list-entry')).toEqual({
      initialData: pages,
      initialDataUpdatedAt: 123,
    })
    const laterVisit = render(
      <List locationKey="list-entry" ready={false} store={store} />,
    )
    expect(screen.getByTestId('list').scrollTop).toBe(0)
    laterVisit.rerender(<List locationKey="list-entry" ready store={store} />)
    expect(screen.getByTestId('list').scrollTop).toBe(600)
  })

  it('restores the page scroller after the layout has reset it', async () => {
    const store = createListReturnStore<ListData>()
    store.save('page-entry', { scrollTop: 480, scrollLeft: 160 })
    const page = document.createElement('main')
    page.dataset.pageScroll = ''
    page.scrollTo = (options?: ScrollToOptions | number, y?: number) => {
      page.scrollTop =
        typeof options === 'number' ? (y ?? 0) : (options?.top ?? 0)
    }
    document.body.append(page)
    try {
      const visit = render(
        <List locationKey="page-entry" target="page" ready store={store} />,
      )
      page.scrollTo({ top: 0 })
      await waitFor(() => expect(page.scrollTop).toBe(480))
      expect(screen.getByTestId('chips').scrollLeft).toBe(160)
      page.scrollTop = 720
      fireEvent.scroll(page)
      visit.unmount()
      expect(store.position('page-entry')?.scrollTop).toBe(720)
    } finally {
      page.remove()
    }
  })

  it.each(['end', 'error'] as const)(
    'stops requesting pages when restoration reaches %s',
    (reason) => {
      const store = createListReturnStore<ListData>()
      store.save('entry', { scrollTop: 450 }, { initialData: pages })
      const fetchNextPage = vi.fn(async () => undefined)
      const query = {
        ...defaultQuery,
        data: { pages: ['first page'] },
        hasNextPage: true,
        fetchNextPage,
      }
      const visit = render(
        <List locationKey="entry" ready store={store} query={query} />,
      )
      expect(fetchNextPage).toHaveBeenCalledExactlyOnceWith({
        cancelRefetch: false,
      })
      expect(screen.getByTestId('list').scrollTop).toBe(0)

      visit.rerender(
        <List
          locationKey="entry"
          ready
          store={store}
          query={{
            ...query,
            hasNextPage: reason === 'error',
            isError: reason === 'error',
          }}
        />,
      )
      expect(fetchNextPage).toHaveBeenCalledOnce()
      expect(screen.getByTestId('list').scrollTop).toBe(450)
    },
  )
})
