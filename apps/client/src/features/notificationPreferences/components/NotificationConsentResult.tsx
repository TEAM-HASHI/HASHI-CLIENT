import { CheckIcon } from '@hashi/hds-icons'
import { DEFAULT_TOAST_TIMEOUT } from '@hashi/hds-ui'
import { useEffect } from 'react'

import warningIcon from '@/shared/assets/icons/map-toast-warning.svg'

export type NotificationPermissionResult = 'granted' | 'denied' | 'dismissed'

interface NotificationConsentResultProps {
  result: NotificationPermissionResult
  now: number
  onClose: () => void
}

export const NotificationConsentResult = ({
  result,
  now,
  onClose,
}: NotificationConsentResultProps) => {
  useEffect(() => {
    const timer = window.setTimeout(onClose, DEFAULT_TOAST_TIMEOUT)
    return () => window.clearTimeout(timer)
  }, [onClose, result])
  if (result === 'dismissed') return null
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now)
  const date = (type: string) => parts.find((part) => part.type === type)?.value
  return (
    <div className="app-mobile-fixed-top z-modal pointer-events-none px-5 pt-10">
      <div
        role="status"
        className="bg-dim flex min-h-17 items-center gap-2.75 rounded-[10px] px-5 py-2.5 text-white"
      >
        {result === 'granted' ? (
          <CheckIcon
            aria-hidden="true"
            className="text-success size-6.5 shrink-0"
          />
        ) : (
          <img
            alt=""
            aria-hidden="true"
            className="size-6.5 shrink-0"
            src={warningIcon}
          />
        )}
        <p className="typo-long-body-1 min-w-0">
          {result === 'granted'
            ? 'Hashi 알림 수신에 동의했어요.'
            : 'Hashi 알림 수신을 거부했어요.'}
          <br />
          <span className="text-warm-gray-100">
            {result === 'granted'
              ? `${date('year')}년 ${date('month')}월 ${date('day')}일`
              : '설정에서 언제든 바꿀 수 있어요'}
          </span>
        </p>
      </div>
    </div>
  )
}
