import { checkIsValidReviewPhotoFiles } from '@/features/review/utils'

export const uploadReviewImages = async (
  files: File[],
  upload: (file: File) => Promise<string>,
) => {
  if (!checkIsValidReviewPhotoFiles(files)) {
    throw new Error('첨부한 리뷰 사진을 확인해주세요.')
  }

  const results = await Promise.allSettled(files.map((file) => upload(file)))
  return results.map((result) => {
    if (result.status === 'rejected') throw result.reason
    return result.value
  })
}
