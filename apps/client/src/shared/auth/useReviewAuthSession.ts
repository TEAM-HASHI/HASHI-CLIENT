import { useSyncExternalStore } from 'react'

import {
  isReviewAuthSession,
  subscribeAuthSession,
} from '@/shared/auth/authSession'

export const useReviewAuthSession = () =>
  useSyncExternalStore(
    subscribeAuthSession,
    isReviewAuthSession,
    isReviewAuthSession,
  )
