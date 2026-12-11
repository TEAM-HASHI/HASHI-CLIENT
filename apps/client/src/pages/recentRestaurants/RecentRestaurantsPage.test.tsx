import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createMemoryRouter,
  RouterProvider,
  useNavigate,
  useLoaderData,
} from 'react-router-dom'

import { RecentRestaurantsContent } from '@/pages/recentRestaurants/RecentRestaurantsPage'
import { clearAuthSession } from '@/shared/auth/authSession'

const restaurants = Array.from({ length: 20 }, (_, index) => ({
  id: index + 1,
  name: `식당 ${index + 1}`,
  rating: 4.8,
  region: '도쿄',
  category: '돈카츠',
  hours: '12:00~19:00',
  price: 'JPY 1,000',
  images: [`https://example.com/${index + 1}.jpg`],
  saved: false,
}))

afterEach(() => {
  cleanup()
  clearAuthSession()
  vi.restoreAllMocks()
})

const Detail = () => {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>목록으로 돌아가기</button>
}

describe('RecentRestaurantsContent', () => {
  it.each(['card', 'photo', 'loading', 'refresh'] as const)(
    '이전 목록의 모든 항목과 스크롤을 %s 상세 방문 후 복원한다',
    async (target) => {
      let visits = 0
      const onSave = vi.fn()
      const freshState = {
        status: 'success' as const,
        restaurants: restaurants.slice(0, 10),
      }
      const List = () => {
        const [renders, rerender] = useState(0)
        const { visit } = useLoaderData() as { visit: number }
        return (
          <>
            <button onClick={() => rerender((count) => count + 1)}>
              목록 다시 렌더
            </button>
            <RecentRestaurantsContent
              state={
                visit === 1
                  ? { status: 'success', restaurants }
                  : target === 'loading' && visit === 2
                    ? { status: 'loading' }
                    : { ...freshState }
              }
              dataUpdatedAt={
                target === 'loading' && visit === 2
                  ? 0
                  : target === 'refresh' && renders > 0
                    ? 200
                    : 100
              }
              onSave={onSave}
              onDelete={vi.fn()}
              onDeleteAll={vi.fn()}
            />
          </>
        )
      }
      const page = document.createElement('main')
      page.dataset.pageScroll = ''
      page.scrollTo = vi.fn((options?: ScrollToOptions | number) => {
        page.scrollTop = typeof options === 'object' ? (options.top ?? 0) : 0
      })
      document.body.append(page)
      try {
        const router = createMemoryRouter(
          [
            {
              path: '/mypage/recent-restaurants',
              element: <List />,
              loader: () => ({ visit: ++visits }),
            },
            { path: '/restaurants/:restaurantId', element: <Detail /> },
          ],
          { initialEntries: ['/mypage/recent-restaurants'] },
        )
        await waitFor(() => expect(router.state.initialized).toBe(true))
        render(<RouterProvider router={router} />)
        const user = userEvent.setup()
        await waitFor(() => expect(page.scrollTo).toHaveBeenCalled())
        page.scrollTop = 960
        fireEvent.scroll(page)
        await user.click(screen.getByRole('button', { name: '식당 20 저장' }))
        expect(onSave).toHaveBeenCalledWith(20)
        expect(router.state.location.pathname).toBe(
          '/mypage/recent-restaurants',
        )
        await user.click(
          target !== 'photo'
            ? await screen.findByRole('button', { name: '식당 20 상세 보기' })
            : screen.getByAltText('식당 20 사진 1'),
        )
        expect(router.state.location.pathname).toBe('/restaurants/20')
        page.scrollTop = 0
        await user.click(
          screen.getByRole('button', { name: '목록으로 돌아가기' }),
        )
        expect(
          await screen.findByRole('button', { name: '식당 20 상세 보기' }),
        ).toBeVisible()
        await waitFor(() => expect(page.scrollTop).toBe(960))
        if (target === 'loading') {
          await user.click(
            await screen.findByRole('button', { name: '식당 20 상세 보기' }),
          )
          page.scrollTop = 0
          await user.click(
            screen.getByRole('button', { name: '목록으로 돌아가기' }),
          )
          expect(
            await screen.findByRole('button', { name: '식당 20 상세 보기' }),
          ).toBeVisible()
          await waitFor(() => expect(page.scrollTop).toBe(960))
        }
        await user.click(screen.getByRole('button', { name: '목록 다시 렌더' }))
        if (target === 'refresh') {
          expect(
            screen.queryByRole('button', { name: '식당 20 상세 보기' }),
          ).not.toBeInTheDocument()
        } else {
          expect(
            await screen.findByRole('button', { name: '식당 20 상세 보기' }),
          ).toBeVisible()
        }
        await act(() => router.navigate('/mypage/recent-restaurants'))
        expect(
          screen.queryByRole('button', { name: '식당 20 상세 보기' }),
        ).not.toBeInTheDocument()
        if (target !== 'loading')
          await waitFor(() => expect(page.scrollTop).toBe(0))
      } finally {
        page.remove()
      }
    },
  )
})
