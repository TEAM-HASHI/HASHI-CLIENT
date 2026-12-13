import { isNotificationId } from './notifications'

export const PUSH_CHANNEL = 'hashi:push:v1'
export const PUSH_USER_AGENT = 'HASHIPush/1'
export const PUSH_TYPES = [
  'RESERVATION_REQUESTED',
  'RESERVATION_REREQUESTED',
  'RESERVATION_CONTACTING',
  'PAYMENT_REQUESTED',
  'PAYMENT_DEADLINE_REMINDER',
  'REFUND_COMPLETED',
  'RESERVATION_CONFIRMED',
  'RESERVATION_UNAVAILABLE',
  'ALTERNATIVE_RESERVATION_FAILED',
  'VISIT_REMINDER',
  'RESERVATION_CANCELED_BY_USER',
  'RESERVATION_CANCELED_BY_RESTAURANT',
  'RESERVATION_PAYMENT_EXPIRED',
  'REVIEW_REQUESTED',
  'POINT_REWARDED',
] as const
export interface NewsPushTarget {
  notificationId: number
  type: (typeof PUSH_TYPES)[number]
  targetId: number | null
}
export interface ServiceNoticePushTarget {
  type: 'SERVICE_NOTICE'
  targetId: number
  notificationId?: never
}
export type PushTarget = NewsPushTarget | ServiceNoticePushTarget
export type NativePushEvent = {
  channel: typeof PUSH_CHANNEL
  documentId: string
} & (
  | { kind: 'received'; scope?: 'notice' }
  | { kind: 'opened'; deliveryId: string; target: PushTarget }
)
export type WebPushMessage = {
  channel: typeof PUSH_CHANNEL
  documentId: string
} & ({ action: 'ready' } | { action: 'ack'; deliveryId: string })
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null
const positiveId = (value: unknown) => {
  if (
    typeof value !== 'number' &&
    (typeof value !== 'string' || !/^[1-9]\d*$/.test(value))
  )
    return null
  const number = Number(value)
  return Number.isSafeInteger(number) && number > 0 ? number : null
}
export const isPushDeliveryId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 256
export const parsePushTarget = (value: unknown): PushTarget | null => {
  if (isRecord(value) && value.type === 'SERVICE_NOTICE') {
    const targetId = positiveId(value.targetId)
    return targetId ? { type: 'SERVICE_NOTICE', targetId } : null
  }
  if (
    !isRecord(value) ||
    typeof value.type !== 'string' ||
    !(PUSH_TYPES as readonly string[]).includes(value.type)
  )
    return null
  const notificationId = positiveId(value.notificationId)
  const targetId = positiveId(value.targetId)
  if (!notificationId || (value.type !== 'POINT_REWARDED' && !targetId))
    return null
  return {
    notificationId,
    type: value.type as NewsPushTarget['type'],
    targetId,
  }
}
export const parseWebPushMessage = (value: unknown): WebPushMessage | null => {
  if (
    !isRecord(value) ||
    value.channel !== PUSH_CHANNEL ||
    !isNotificationId(value.documentId)
  )
    return null
  const identity = {
    channel: PUSH_CHANNEL,
    documentId: value.documentId,
  } as const
  if (value.action === 'ready') return { ...identity, action: 'ready' }
  if (value.action === 'ack' && isPushDeliveryId(value.deliveryId))
    return { ...identity, action: 'ack', deliveryId: value.deliveryId }
  return null
}
export const parseNativePushEvent = (
  value: unknown,
): NativePushEvent | null => {
  if (
    !isRecord(value) ||
    value.channel !== PUSH_CHANNEL ||
    !isNotificationId(value.documentId)
  )
    return null
  const identity = {
    channel: PUSH_CHANNEL,
    documentId: value.documentId,
  } as const
  if (value.kind === 'received') {
    if (value.scope !== undefined && value.scope !== 'notice') return null
    return {
      ...identity,
      kind: 'received',
      ...(value.scope === 'notice' ? { scope: 'notice' as const } : {}),
    }
  }
  if (value.kind !== 'opened' || !isPushDeliveryId(value.deliveryId))
    return null
  const target = parsePushTarget(value.target)
  return target
    ? { ...identity, kind: 'opened', deliveryId: value.deliveryId, target }
    : null
}
