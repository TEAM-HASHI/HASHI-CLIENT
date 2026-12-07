import { useId } from 'react'

import { NewsNotificationIcon } from '@/pages/notifications/components/NewsNotificationIcon'
import type {
  NewsNotificationTypes,
  NotificationDestinationTypes,
} from '@/pages/notifications/types'
import {
  formatNotificationTime,
  getNotificationDestination,
} from '@/pages/notifications/utils/notificationNews'
import { cn } from '@/shared/utils'

interface NewsNotificationItemProps {
  notification: NewsNotificationTypes
  now: number
  onSelect: (
    notification: NewsNotificationTypes,
    destination: NotificationDestinationTypes,
  ) => void
}

export const NewsNotificationItem = ({
  notification,
  now,
  onSelect,
}: NewsNotificationItemProps) => {
  const descriptionId = useId()
  const timeId = useId()
  return (
    <li className="border-warm-gray-100 border-b">
      <button
        type="button"
        aria-label={`${notification.isRead ? '읽음' : '안 읽음'}: ${notification.title}`}
        aria-describedby={`${descriptionId} ${timeId}`}
        onClick={() =>
          onSelect(notification, getNotificationDestination(notification))
        }
        className="flex min-h-25.75 w-full items-center gap-3 py-5 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <NewsNotificationIcon
          kind={notification.kind}
          isRead={notification.isRead}
        />
        <span className="flex min-w-0 flex-1 items-start">
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <span
              title={notification.title}
              className={cn(
                'typo-sub-header-3 block truncate leading-4.5 text-black',
                notification.isRead && 'text-warm-gray-300',
              )}
            >
              {notification.title}
            </span>
            <span
              id={descriptionId}
              className="typo-body-7 text-warm-gray-300 block leading-4.25 [overflow-wrap:anywhere] break-keep whitespace-pre-line"
            >
              {notification.description}
            </span>
          </span>
          <time
            id={timeId}
            dateTime={notification.createdAt}
            className={cn(
              'typo-caption-3 text-cool-gray-500 min-w-11 shrink-0 text-right leading-3.25 whitespace-nowrap',
              notification.isRead && 'text-warm-gray-300',
            )}
          >
            {formatNotificationTime(notification.createdAt, now)}
          </time>
        </span>
      </button>
    </li>
  )
}
