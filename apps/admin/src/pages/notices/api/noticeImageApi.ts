import { uploadMediaAsset } from '@/shared/api/uploadMediaAsset'

export const validateNoticeImage = (file: File) => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('JPG, PNG, WebP 이미지만 첨부할 수 있습니다.')
  if (file.size <= 0 || file.size > 10 * 1024 * 1024)
    throw new Error('이미지는 한 장당 10MB 이하로 첨부해주세요.')
}

export const uploadNoticeImage = async (
  file: File,
  signal: AbortSignal,
): Promise<string> => {
  validateNoticeImage(file)
  return uploadMediaAsset(file, 'NOTICE', signal)
}
