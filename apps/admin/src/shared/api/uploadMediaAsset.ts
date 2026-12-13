import { createMediaUploader } from '@hashi/media-upload'

import { request } from '@/shared/api/request'

export type { MediaPurpose } from '@hashi/media-upload'
export const uploadMediaAsset = createMediaUploader(request)
