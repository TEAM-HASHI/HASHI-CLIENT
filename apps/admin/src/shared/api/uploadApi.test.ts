import { describe, expect, it, vi } from 'vitest'
import { uploadApi } from '@/shared/api/uploadApi'
import { uploadMediaAsset } from '@/shared/api/uploadMediaAsset'

vi.mock('@/shared/api/uploadMediaAsset', () => ({ uploadMediaAsset: vi.fn() }))

describe('uploadApi', () => {
  it('returns the ready asset ID and original preview file for a menu', async () => {
    const file = new File(['image'], 'menu.webp', { type: 'image/webp' })
    const { signal } = new AbortController()
    vi.mocked(uploadMediaAsset).mockResolvedValueOnce('menu-asset')
    await expect(
      uploadApi.uploadImage(file, 'RESTAURANT_MENU', signal),
    ).resolves.toEqual({ assetId: 'menu-asset', file })
    expect(uploadMediaAsset).toHaveBeenCalledWith(
      file,
      'RESTAURANT_MENU',
      signal,
    )
  })
})
