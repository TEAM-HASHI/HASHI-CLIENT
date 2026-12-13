import { useEffect, useRef } from 'react'

import { isApiError } from '@/shared/api/apiError'
import { uploadMediaAsset } from '@/shared/api/uploadMediaAsset'
import {
  getAuthSessionVersion,
  subscribeAuthSession,
} from '@/shared/auth/authSession'

interface UploadSession {
  controller: AbortController
  ready: WeakMap<File, string>
}

export const useImageUpload = (
  purpose: 'PROFILE' | 'REVIEW',
  draftId?: number | null,
) => {
  const session = useRef<UploadSession | null>(null)

  useEffect(() => {
    const version = getAuthSessionVersion()
    const controller = new AbortController()
    session.current = { controller, ready: new WeakMap() }
    const unsubscribe = subscribeAuthSession(() => {
      if (getAuthSessionVersion() !== version) controller.abort()
    })
    return () => {
      unsubscribe()
      controller.abort()
    }
  }, [purpose, draftId])

  const currentSession = () => {
    if (!session.current) throw new Error('Image upload session is unavailable')
    session.current.controller.signal.throwIfAborted()
    return session.current
  }

  const upload = async (file: File) => {
    const {
      controller: { signal },
      ready,
    } = currentSession()
    const cached = ready.get(file)
    if (cached) return cached

    const assetId = await uploadMediaAsset(file, purpose, signal)
    signal.throwIfAborted()
    ready.set(file, assetId)
    return assetId
  }

  const submit = async <T>(files: File[], save: () => Promise<T>) => {
    const { ready } = currentSession()
    try {
      return await save()
    } catch (error) {
      if (
        isApiError(error) &&
        ['MEDIA-001', 'MEDIA-005', 'MEDIA-006', 'MEDIA-007'].includes(
          error.code,
        )
      ) {
        files.forEach((file) => ready.delete(file))
      }
      throw error
    }
  }

  return { upload, submit }
}
