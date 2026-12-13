import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { noticeApi } from '@/pages/notices/api/noticeApi'
import { NoticesPage } from '@/pages/notices/NoticesPage'
vi.mock('@/pages/notices/api/noticeApi', () => ({
  noticeApi: { list: vi.fn(), delete: vi.fn() },
}))
it('shows the type returned by the server independently of publication status', async () => {
  vi.mocked(noticeApi.list).mockResolvedValue({
    notices: [
      { noticeId: 1, title: '새 이벤트', type: 'EVENT', status: 'PUBLISHED' },
      { noticeId: 2, title: '새 업데이트', type: 'UPDATE', status: 'DRAFT' },
      { noticeId: 3, title: '기존 공지', status: 'DRAFT' },
    ],
    totalCount: 3,
    totalPages: 1,
  })
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <NoticesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const eventRow = (
    await screen.findByRole('link', { name: '새 이벤트' })
  ).closest('tr')!
  expect(within(eventRow).getByText('이벤트')).toBeInTheDocument()
  expect(within(eventRow).getByText('게시됨')).toBeInTheDocument()
  expect(
    within(
      screen.getByRole('link', { name: '새 업데이트' }).closest('tr')!,
    ).getByText('업데이트'),
  ).toBeInTheDocument()
  expect(
    within(
      screen.getByRole('link', { name: '기존 공지' }).closest('tr')!,
    ).getByText('공지'),
  ).toBeInTheDocument()
})
