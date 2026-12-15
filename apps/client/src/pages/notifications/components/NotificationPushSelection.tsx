import { Button } from '@hashi/hds-ui'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type {
  NativePushEvent,
  NewsPushTarget,
} from '@hashi/mobile-webview-protocol/push'
import type {
  NewsNotificationSelectionTypes,
  NotificationDestinationTypes,
} from '@/pages/notifications/types'
import { toNewsNotificationSelection } from '@/pages/notifications/utils/newsNotificationModel'
import { NotificationLoadError } from '@/features/notification/components/NotificationLoadError'
import { LoadingScreen } from '@/shared/components/loadingScreen'

interface NotificationPushSelectionProps {
  intent: Extract<NativePushEvent, { kind: 'opened' }> & {
    target: NewsPushTarget
  }
  onSelect: (
    notification: NewsNotificationSelectionTypes,
  ) => Promise<NotificationDestinationTypes | undefined>
  onResolved: (destination: NotificationDestinationTypes) => void
  onDismiss: () => void
}
export const NotificationPushSelection = ({
  intent,
  onSelect,
  onResolved,
  onDismiss,
}: NotificationPushSelectionProps) => {
  const callbacks = useRef({ onSelect, onResolved })
  useLayoutEffect(() => {
    callbacks.current = { onSelect, onResolved }
  }, [onSelect, onResolved])
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  const request = useRef<{
    attempt: number
    promise: Promise<NotificationDestinationTypes | undefined>
  } | null>(null)
  useEffect(() => {
    let active = true
    if (request.current?.attempt !== attempt) {
      request.current = {
        attempt,
        promise: callbacks.current.onSelect(
          toNewsNotificationSelection(intent.target),
        ),
      }
    }
    void request.current.promise
      .then((destination) => {
        if (!active) return
        if (destination) callbacks.current.onResolved(destination)
        else setFailed(true)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [attempt, intent.target])
  if (!failed) return <LoadingScreen message="알림을 열고 있어요" />
  return (
    <>
      <NotificationLoadError
        className="pt-50"
        onRetry={() => {
          setFailed(false)
          setAttempt((value) => value + 1)
        }}
      />
      <div className="mt-4 flex justify-center">
        <Button size="sm" variant="neutral" onClick={onDismiss}>
          소식 알림 보기
        </Button>
      </div>
    </>
  )
}
