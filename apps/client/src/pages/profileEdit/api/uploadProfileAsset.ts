import {
  checkIsSupportedProfileImageMimeType,
  PROFILE_IMAGE_MAX_FILE_SIZE_BYTES,
} from '@/features/profile/constants/profileImage'
import { uploadMediaAsset } from '@/shared/api/uploadMediaAsset'

export const uploadProfileAsset = async (
  file: File,
  signal: AbortSignal,
): Promise<string> => {
  if (
    !checkIsSupportedProfileImageMimeType(file.type) ||
    file.size === 0 ||
    file.size > PROFILE_IMAGE_MAX_FILE_SIZE_BYTES
  ) {
    throw new Error('Invalid profile image')
  }
  return uploadMediaAsset(file, 'PROFILE', signal)
}
