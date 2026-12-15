import type { components } from '@/shared/api/generated/openapi'

type Schema = components['schemas']
export type NotificationData = Required<
  Omit<Schema['NotificationResponse'], 'targetId'>
> & { targetId: number | null }
export type NotificationListData = Required<
  Omit<Schema['NotificationListResponse'], 'notifications' | 'nextCursor'>
> & { notifications: NotificationData[]; nextCursor: number | null }
export type NotificationUnreadData = Required<
  Schema['NotificationUnreadResponse']
>
