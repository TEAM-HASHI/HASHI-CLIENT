import { afterEach, describe, expect, it, vi } from 'vitest'
import { request } from '@/shared/api/request'
import { uploadApi } from '@/shared/api/uploadApi'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))
const api = vi.mocked(request)

afterEach(() => {
  vi.unstubAllGlobals()
  api.mockReset()
})

describe('uploadApi', () => {
  it('returns an asset ID only after the purpose-specific upload is READY', async () => {
    const file = new File(['image'], 'image.webp', { type: 'image/webp' })
    const upload = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', upload)
    api
      .mockResolvedValueOnce({
        uploads: [
          {
            assetId: 'new-asset',
            uploadUrl: 'https://upload.example/image',
            uploadMethod: 'PUT',
          },
        ],
      })
      .mockResolvedValueOnce({
        assets: [{ assetId: 'new-asset', status: 'READY' }],
      })
    const signal = new AbortController().signal

    await expect(
      uploadApi.uploadImage(file, 'MAGAZINE_THUMBNAIL', signal),
    ).resolves.toMatchObject({
      assetId: 'new-asset',
      fileUrl: expect.stringMatching(/^data:image\/webp/),
      fileName: 'image.webp',
    })
    expect(api).toHaveBeenNthCalledWith(1, '/api/v1/media/assets', {
      method: 'post',
      signal,
      json: {
        purpose: 'MAGAZINE_THUMBNAIL',
        files: [{ contentType: 'image/webp', fileSize: 5 }],
      },
    })
    expect(upload).toHaveBeenCalledWith(
      'https://upload.example/image',
      expect.objectContaining({ method: 'PUT', body: file, signal }),
    )
    expect(api).toHaveBeenNthCalledWith(2, '/api/v1/media/assets/complete', {
      method: 'post',
      signal,
      json: { assetIds: ['new-asset'] },
    })
  })

  it('rejects a failed media conversion', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
    api
      .mockResolvedValueOnce({
        uploads: [
          {
            assetId: 'new-asset',
            uploadUrl: 'https://upload.example/image',
            uploadMethod: 'PUT',
          },
        ],
      })
      .mockResolvedValueOnce({
        assets: [{ assetId: 'new-asset', status: 'FAILED' }],
      })
    await expect(
      uploadApi.uploadImage(
        new File(['image'], 'menu.png', { type: 'image/png' }),
        'RESTAURANT_MENU',
      ),
    ).rejects.toThrow('이미지 처리에 실패')
  })
})
