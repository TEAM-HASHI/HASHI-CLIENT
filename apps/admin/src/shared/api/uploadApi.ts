import {
  uploadMediaAsset,
  type MediaPurpose,
} from '@/shared/api/uploadMediaAsset'

export type UploadUsage = Extract<
  MediaPurpose,
  | 'RESTAURANT'
  | 'RESTAURANT_MENU'
  | 'MAGAZINE_BANNER'
  | 'MAGAZINE_THUMBNAIL'
  | 'MAGAZINE_CARD_NEWS'
>

export interface UploadedImage {
  assetId: string
  file: File
}

export const uploadApi = {
  async uploadImage(
    file: File,
    usage: UploadUsage,
    signal: AbortSignal,
  ): Promise<UploadedImage> {
    const assetId = await uploadMediaAsset(file, usage, signal)
    return { assetId, file }
  },
}
