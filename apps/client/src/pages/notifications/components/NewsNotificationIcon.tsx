import {
  CalendarCancelIcon,
  CalendarCheckIcon,
  CalendarIcon,
  CalendarNewIcon,
  CalendarPendingIcon,
  ChecklistIcon,
  ChecklistSuccessIcon,
  ClockLineIcon,
  MoneyIcon,
  MoneySmallIcon,
  WarningOutlineIcon,
} from '@hashi/hds-icons'

import type { NewsNotificationTypes } from '@/pages/notifications/types'
import { cn } from '@/shared/utils'

interface NewsNotificationIconProps {
  kind: NewsNotificationTypes['kind']
  isRead: boolean
}

export const NewsNotificationIcon = ({
  kind,
  isRead,
}: NewsNotificationIconProps) => {
  const isReviewIcon = kind === 'reviewRequested' || kind === 'pointsGranted'
  const renderIcon = () => {
    switch (kind) {
      case 'reservationRequested':
        return <CalendarIcon className="size-6" />
      case 'newTimeRequested':
        return <CalendarNewIcon className="size-6" />
      case 'reservationChecking':
        return <CalendarPendingIcon className="size-6" />
      case 'reservationConfirmed':
        return <CalendarCheckIcon className="size-6" />
      case 'feeRefunded':
        return <MoneyIcon className="size-6" />
      case 'paymentRequested':
        return <MoneySmallIcon className="text-cool-gray-900 size-4" />
      case 'paymentReminder':
        return <MoneySmallIcon className="text-primary-400 size-4" />
      case 'reservationUnavailable':
        return <WarningOutlineIcon className="size-6" />
      case 'visitReminder':
        return <ClockLineIcon className="size-6" />
      case 'canceledByUser':
      case 'alternativeReservationUnavailable':
      case 'canceledByRestaurant':
      case 'paymentExpired':
        return <CalendarCancelIcon className="size-6" />
      case 'reviewRequested':
        return <ChecklistIcon className="size-5" />
      case 'pointsGranted':
        return <ChecklistSuccessIcon className="size-5" />
    }
  }

  return (
    <span
      aria-hidden="true"
      className="bg-secondary-200 flex size-8.5 shrink-0 items-center justify-center rounded-full"
    >
      <span
        className={cn(
          'flex size-6 items-center justify-center',
          isReviewIcon && 'justify-end',
          isRead && 'opacity-30',
        )}
      >
        {renderIcon()}
      </span>
    </span>
  )
}
