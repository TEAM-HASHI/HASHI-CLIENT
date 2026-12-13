import { describe, expect, it, vi } from 'vitest'

import { uploadReviewImages } from '@/features/review/api/uploadReviewImages'
import { REVIEW_PHOTO_MAX_SIZE_BYTES } from '@/features/review/constants'

const first = new File(['a'], 'first.jpg', { type: 'image/jpeg' })
const second = new File(['b'], 'second.png', { type: 'image/png' })

describe('uploadReviewImages', () => {
  it.each([
    [new File(['image'], 'review.gif', { type: 'image/gif' })],
    [new File([], 'empty.jpg', { type: 'image/jpeg' })],
    [
      new File(
        [new ArrayBuffer(REVIEW_PHOTO_MAX_SIZE_BYTES + 1)],
        'large.png',
        { type: 'image/png' },
      ),
    ],
  ])('rejects an invalid file before uploading any image', async (file) => {
    const upload = vi.fn()
    await expect(uploadReviewImages([first, file], upload)).rejects.toThrow()
    expect(upload).not.toHaveBeenCalled()
  })

  it('keeps selection order even when the last image is ready first', async () => {
    let finish!: (id: string) => void
    const upload = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<string>((resolve) => {
            finish = resolve
          }),
      )
      .mockResolvedValueOnce('asset-b')
    const pending = uploadReviewImages([first, second], upload)
    expect(upload).toHaveBeenCalledTimes(2)
    finish('asset-a')
    await expect(pending).resolves.toEqual(['asset-a', 'asset-b'])
  })

  it('skips upload for an empty selection', async () => {
    const upload = vi.fn()
    await expect(uploadReviewImages([], upload)).resolves.toEqual([])
    expect(upload).not.toHaveBeenCalled()
  })
})
