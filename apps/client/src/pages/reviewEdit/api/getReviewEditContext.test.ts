import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getReviewEditContext } from '@/pages/reviewEdit/api/getReviewEditContext'
import { request } from '@/shared/api/request'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))

beforeEach(() => {
  vi.mocked(request).mockReset()
})

describe('getReviewEditContext', () => {
  it('uses the dedicated edit-context endpoint', async () => {
    const context = {
      reviewId: 5,
      images: [
        {
          reviewImageId: 23,
          fileKey: 'uploads/reviews/first.jpg',
          imageUrl: 'https://cdn.hashi.kr/first.jpg',
          displayOrder: 0,
        },
        {
          reviewImageId: 24,
          imageAssetId: 'asset-24',
          imageUrl: 'https://cdn.hashi.kr/24.webp',
          displayOrder: 1,
        },
      ],
    }
    vi.mocked(request).mockResolvedValue(context)

    await expect(getReviewEditContext(5)).resolves.toEqual(context)
    expect(request).toHaveBeenCalledWith('/api/v1/reviews/me/5/edit-context')
  })

  it.each([undefined, null])(
    'keeps a saved association without a preview (%s)',
    async (imageUrl) => {
      const context = { reviewId: 5, images: [{ reviewImageId: 17, imageUrl }] }
      vi.mocked(request).mockResolvedValue(context)
      await expect(getReviewEditContext(5)).resolves.toEqual(context)
    },
  )

  it.each([
    null,
    { images: [{ reviewImageId: 0, imageUrl: 'first.jpg' }] },
    {
      images: [
        { reviewImageId: 5, imageUrl: 'one.jpg' },
        { reviewImageId: 5, imageUrl: 'two.jpg' },
      ],
    },
    { reviewId: 5 },
    { reviewId: 5, images: [{ imageUrl: 'https://cdn.hashi.kr/first.jpg' }] },
    {
      reviewId: 5,
      images: Array.from({ length: 11 }, (_, index) => ({
        reviewImageId: index + 1,
        imageUrl: `https://cdn.hashi.kr/${index}.jpg`,
      })),
    },
  ])(
    'rejects incomplete edit context so saving cannot erase photos',
    async (data) => {
      vi.mocked(request).mockResolvedValue(data)

      await expect(getReviewEditContext(5)).rejects.toThrow()
    },
  )
})
