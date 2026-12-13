import { beforeEach, expect, it, vi } from 'vitest'
import { request } from '@/shared/api/request'
import { noticeApi, type SaveNotice } from '@/pages/notices/api/noticeApi'
vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))
beforeEach(() => vi.clearAllMocks())

it.each([null, 7])(
  'sends the selected type through the existing save endpoint (id=%s)',
  async (id) => {
    const body: SaveNotice = {
      type: 'UPDATE',
      title: '제목',
      body: [{ type: 'PARAGRAPH', items: [[{ text: '내용', bold: true }]] }],
      imageAssetIds: ['image-1'],
    }
    await noticeApi.save(id, body)
    expect(request).toHaveBeenCalledWith(
      id === null ? '/api/v1/admin/notices' : '/api/v1/admin/notices/7',
      { method: id === null ? 'post' : 'put', json: body },
    )
  },
)

it('does not add unconfirmed push options to publication', async () => {
  await noticeApi.publish(7)
  expect(request).toHaveBeenCalledWith('/api/v1/admin/notices/7/publication', {
    method: 'post',
  })
})
