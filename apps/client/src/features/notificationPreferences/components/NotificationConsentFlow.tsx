import { Button } from '@hashi/hds-ui'
import { NotificationConsentDialog } from '@/features/notificationPreferences/components/NotificationConsentDialog'
import { NotificationConsentResult } from '@/features/notificationPreferences/components/NotificationConsentResult'
import type { useFirstNotificationConsent } from '@/features/notificationPreferences/hooks/useFirstNotificationConsent'

interface NotificationConsentFlowProps {
  flow: ReturnType<typeof useFirstNotificationConsent>
}
export const NotificationConsentFlow = ({
  flow,
}: NotificationConsentFlowProps) => (
  <>
    {flow.loadError && (
      <div role="alert" className="px-5">
        <p>알림 설정을 확인하지 못했어요.</p>
        <Button size="sm" onClick={flow.retryLoad}>
          다시 불러오기
        </Button>
      </div>
    )}
    <NotificationConsentDialog
      open={flow.open}
      pending={flow.pending}
      acceptDisabled={flow.acceptDisabled}
      errorMessage={flow.errorMessage}
      onRetryLoad={
        flow.errorMessage && !flow.pending ? flow.retryLoad : undefined
      }
      onAccept={flow.onAccept}
      onDecline={flow.onDecline}
    />
    {flow.result && (
      <NotificationConsentResult
        result={flow.result.permission}
        now={flow.result.now}
        onClose={flow.onCloseResult}
      />
    )}
  </>
)
