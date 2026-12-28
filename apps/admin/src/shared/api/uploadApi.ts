import { uploadMediaImage } from '@/shared/api/noticeImageApi'
import type { MediaUploadPurpose } from '@/shared/api/noticeImageApi'

export type UploadUsage = Exclude<
  MediaUploadPurpose,
  'PROFILE' | 'REVIEW' | 'NOTICE'
>

export interface UploadedImage {
  assetId: string
  fileUrl: string
  fileName: string
}

export type RegistrationImage =
  | (UploadedImage & { fileKey?: never })
  | (Omit<UploadedImage, 'assetId'> & { fileKey: string; assetId?: never })

const readPreview = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () =>
      reject(new Error('이미지 미리보기를 열 수 없습니다.'))
    reader.readAsDataURL(file)
  })

export const uploadApi = {
  async uploadImage(
    file: File,
    usage: UploadUsage,
    signal = new AbortController().signal,
  ): Promise<UploadedImage> {
    const fileUrl = await readPreview(file)
    const assetId = await uploadMediaImage(file, usage, signal)
    return { assetId, fileUrl, fileName: file.name }
  },
}
