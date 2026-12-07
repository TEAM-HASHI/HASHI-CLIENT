import { useCallback, useState } from 'react'

import { NotificationConsentDialog } from '@/features/notificationPreferences/components/NotificationConsentDialog'
import {
  NotificationConsentResult,
  type NotificationPermissionResult,
} from '@/features/notificationPreferences/components/NotificationConsentResult'

interface NotificationConsentPreviewProps {
  permissionResult: NotificationPermissionResult
}

/** 홈에서 확인한 검수 결과를 표시한다. 실제 권한 요청·동의 저장·최초 실행 판단은 연결하지 않는다. */
export const NotificationConsentPreview = ({
  permissionResult,
}: NotificationConsentPreviewProps) => {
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
