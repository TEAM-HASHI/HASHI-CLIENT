import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { request } from '@/shared/api/request'
import { uploadNoticeImage } from '@/shared/api/noticeImageApi'
import { EventBannersPage } from '@/pages/eventBanners/EventBannersPage'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))
vi.mock('@/shared/api/noticeImageApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/noticeImageApi')>()),
  uploadNoticeImage: vi.fn(),
}))
const api = vi.mocked(request)
const url = '/api/v1/admin/event-banners'
const setup = (count: number, active: number) => {
  const user = userEvent.setup()
  const banners = Array.from({ length: count }, (_, i) => ({
    bannerId: i + 1,
    active: i < active,
    displayOrder: i < active ? i + 1 : null,
    imageAssetId: 'asset-' + i,
    imageUrl: '/banner-' + i + '.png',
  }))
  api.mockResolvedValue({ banners, totalPages: 1, page: 0, totalCount: count })
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <EventBannersPage />
    </QueryClientProvider>,
  )
  return user
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  api.mockReset()
})
describe('이벤트 배너', () => {
  it('첫 배너는 이미지 처리 후 비활성으로 등록하고 주소를 생략할 수 있다', async () => {
    const user = setup(0, 0)
    expect(await screen.findByText('등록된 배너가 없습니다')).toBeVisible()
    await user.click(screen.getByText('배너 등록'))
    const save = screen.getByRole('button', { name: '저장' })
    expect(save).toBeDisabled()
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL = () => 'blob:preview'
        static revokeObjectURL = vi.fn()
      },
    )
    vi.mocked(uploadNoticeImage).mockResolvedValue('new-id')
    await user.upload(
      screen.getByLabelText('배너 이미지 선택'),
      new File(['image'], 'file.png', { type: 'image/png' }),
    )
    await user.click(save)
    expect(api).toHaveBeenCalledWith(url, {
      method: 'post',
      json: { imageAssetId: 'new-id', linkUrl: null },
    })
    await waitFor(() => expect(screen.queryByText('저장')).toBeNull())
  })
  it('주소 수정 시 잘못된 URL은 거절하고 이미지 ID는 보존한다', async () => {
    const user = setup(1, 1)
    await user.click(await screen.findByText('수정'))
    const input = screen.getByRole('textbox')
    await user.type(input, 'javascript:alert(1)')
    const save = screen.getByRole('button', { name: '저장' })
    expect(save).toBeDisabled()
    await user.clear(input)
    await user.type(input, 'https://hashi.kr/friend-invite')
    await user.click(save)
    expect(api).toHaveBeenCalledWith(url + '/1', {
      method: 'put',
      json: {
        imageAssetId: 'asset-0',
        linkUrl: 'https://hashi.kr/friend-invite',
      },
    })
  })
  it('이미지 교체가 실패해도 기존 이미지로 링크를 수정할 수 있다', async () => {
    const user = setup(1, 1)
    await user.click(await screen.findByText('수정'))
    await user.type(
      screen.getByRole('textbox'),
      'https://hashi.kr/friend-invite',
    )
    vi.mocked(uploadNoticeImage).mockRejectedValueOnce(
      new Error('이미지 처리에 실패했습니다.'),
    )
    await user.upload(
      screen.getByLabelText('배너 이미지 선택'),
      new File(['image'], 'replacement.png', { type: 'image/png' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '이미지 처리에 실패했습니다.',
    )
    expect(screen.getByRole('img', { name: '배너 미리보기' })).toHaveAttribute(
      'src',
      '/banner-0.png',
    )
    await user.click(screen.getByRole('button', { name: '저장' }))
    expect(api).toHaveBeenCalledWith(url + '/1', {
      method: 'put',
      json: {
        imageAssetId: 'asset-0',
        linkUrl: 'https://hashi.kr/friend-invite',
      },
    })
  })
  it.each([1, 5])('노출 %i개에서 정책 한도를 지킨다', async (n) => {
    const user = setup(n + 1, n)
    const show = await screen.findByRole('button', { name: '노출 시작' })
    const hide = screen.getAllByRole('button', { name: '노출 중단' })[0]
    if (n === 1) {
      expect(hide).toBeDisabled()
      await user.click(show)
      expect(api).toHaveBeenCalledWith(url + '/2/activation', { method: 'put' })
    } else {
      expect(show).toBeDisabled()
      await user.click(hide)
      expect(api).toHaveBeenCalledWith(url + '/1/activation', {
        method: 'delete',
      })
    }
  })
  it('활성 ID만 순서대로 보내며 충돌 시 목록을 다시 읽는다', async () => {
    const user = setup(4, 3)
    const down = await screen.findByRole('button', { name: '배너 1 아래로' })
    api.mockRejectedValueOnce(new Error('순서가 변경되었습니다'))
    await user.click(down)
    expect(api).toHaveBeenCalledWith(url + '/active-order', {
      method: 'put',
      json: { bannerIds: [2, 1, 3] },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '순서가 변경되었습니다',
    )
    expect(api).toHaveBeenLastCalledWith(url, {
      searchParams: { page: 0, size: 20 },
    })
  })
})
