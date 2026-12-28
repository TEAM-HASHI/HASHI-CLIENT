import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { isCurrentNativePushDelivery } from '@/shared/notifications/nativePush'

interface DetailResult {
  isSuccess: boolean
}

/** Public detail loading owns retries; only its current successful delivery is acknowledged. */
export const useServiceNoticePush = (
  deliveryId: string | null,
  refetch: (options: { cancelRefetch: false }) => Promise<DetailResult>,
  onComplete: () => void,
) => {
  const callbacks = useRef({ refetch, onComplete })
  useLayoutEffect(() => {
    callbacks.current = { refetch, onComplete }
  }, [refetch, onComplete])
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!deliveryId) return
    let active = true
    // Query owns request sharing and can replace an aborted StrictMode subscription.
    void callbacks.current
      .refetch({ cancelRefetch: false })
      .then((result) => {
        if (
          active &&
          result.isSuccess &&
          isCurrentNativePushDelivery(deliveryId)
        )
          callbacks.current.onComplete()
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [attempt, deliveryId])
  return useCallback(() => setAttempt((value) => value + 1), [])
}
