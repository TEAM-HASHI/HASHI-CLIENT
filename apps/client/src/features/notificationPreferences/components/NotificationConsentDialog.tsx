import { HashiPickIcon } from '@hashi/hds-icons'
import { Button, Checkbox, Dialog } from '@hashi/hds-ui'
import { useState } from 'react'

interface NotificationConsentDialogProps {
  open: boolean
  onAccept: (marketingConsent: boolean) => void
  onDecline: () => void
  pending?: boolean
  acceptDisabled?: boolean
  errorMessage?: string
  onRetryLoad?: () => void
}

export const NotificationConsentDialog = ({
  open,
  onAccept,
  onDecline,
  pending = false,
  acceptDisabled = false,
  errorMessage,
  onRetryLoad,
}: NotificationConsentDialogProps) => {
  const [marketingConsent, setMarketingConsent] = useState(false)
  return (
    <Dialog.Root type="alertdialog" open={open}>
      <Dialog.Content className="rounded-[20px] px-[27.5px] py-7.75">
        <Dialog.Header className="gap-1">
          <div>
            <span
              aria-hidden="true"
              className="flex h-10 items-center justify-center"
            >
              <HashiPickIcon className="size-12.5 shrink-0" />
            </span>
            <Dialog.Title>Hashi의 알림을 받아보세요</Dialog.Title>
          </div>
          <Dialog.Description className="typo-body-6 leading-[1.36]">
            예약 진행 상황을 바로 받아볼 수 있어요
          </Dialog.Description>
        </Dialog.Header>
        <Dialog.Body className="mt-5.5 text-center">
          <Checkbox
            disabled={pending}
            checked={marketingConsent}
            onChange={(event) => setMarketingConsent(event.target.checked)}
            className="typo-sub-header-3 text-cool-gray-900 [&>span:first-of-type]:border-cool-gray-900 gap-1 text-left leading-[normal] [&>span:first-of-type]:size-3 [&>span:first-of-type]:rounded-none [&>span:first-of-type]:border [&>span:first-of-type]:bg-white [&>span:first-of-type>svg]:size-3"
          >
            (선택) 광고성 정보 앱 푸시 수신 동의
          </Checkbox>
          <p className="typo-body-7 text-primary-200 mt-3 leading-[normal]">
            Hashi의 할인·이벤트 등 광고성 정보를
            <br />앱 푸시로 받아요.
          </p>
          {errorMessage && (
            <div role="alert" className="typo-body-5 mt-3">
              <p>{errorMessage}</p>
              {onRetryLoad && (
                <Button size="sm" variant="neutral" onClick={onRetryLoad}>
                  다시 불러오기
                </Button>
              )}
            </div>
          )}
        </Dialog.Body>
        <Dialog.Footer className="mt-5.5">
          <Button
            size="md"
            variant="neutral"
            disabled={pending}
            onClick={() => onDecline()}
          >
            괜찮아요
          </Button>
          <Button
            size="md"
            disabled={pending || acceptDisabled}
            onClick={() => onAccept(marketingConsent)}
          >
            받을게요
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog.Root>
  )
}
