import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { NotificationConsentDialog } from '@/features/notificationPreferences/components/NotificationConsentDialog'
import {
  NotificationConsentResult,
  type NotificationPermissionResult,
} from '@/features/notificationPreferences/components/NotificationConsentResult'

/** UI 검수만 담당한다. 실제 권한 요청·동의 저장·최초 실행 판단은 연결하지 않는다. */
export const NotificationConsentPreview = () => {
  const [params] = useSearchParams()
  const scenario = import.meta.env.DEV
    ? params.get('previewNotificationConsent')
    : null
  if (
    scenario !== 'granted' &&
    scenario !== 'denied' &&
    scenario !== 'dismissed'
  )
    return null
  return <ConsentPreview key={scenario} permissionResult={scenario} />
}

const ConsentPreview = ({
  permissionResult,
}: {
  permissionResult: NotificationPermissionResult
}) => {
  const [open, setOpen] = useState(true)
  const [result, setResult] = useState<NotificationPermissionResult | null>(
    null,
  )
  const [now, setNow] = useState(Date.now)
  const handleCloseResult = useCallback(() => setResult(null), [])
  const handleResult = (next: NotificationPermissionResult) => {
    setOpen(false)
    setNow(Date.now())
    setResult(next)
  }
  return (
    <>
      <NotificationConsentDialog
        open={open}
        onDecline={() => handleResult('denied')}
        onAccept={() => handleResult(permissionResult)}
      />
      {result && (
        <NotificationConsentResult
          result={result}
          now={now}
          onClose={handleCloseResult}
        />
      )}
    </>
  )
}

export default NotificationConsentPreview
