import {
  parsePushTarget,
  type PushTarget,
} from '@hashi/mobile-webview-protocol/push'

export interface PushMessage {
  data?: unknown
  messageId?: unknown
  notification?: { title?: string }
}
interface Delivery {
  deliveryId: string
  target: PushTarget
}
interface Banner {
  target: PushTarget
  key: string
}
interface PushSnapshot {
  receivedRevision: number
  receivedNoticeRevision: number
  pending: Delivery | null
  banner: Banner | null
}

// Memory only: never retain raw FCM titles, bodies, URLs, tokens or SDK messages.
export const createPushInbox = () => {
  let snapshot: PushSnapshot = {
    receivedRevision: 0,
    receivedNoticeRevision: 0,
    pending: null,
    banner: null,
  }
  let active = false
  let sequence = 0
  let generation = 0
  let activityRevision = 0
  const received = new Set<string>()
  const opened = new Set<string>()
  const listeners = new Set<() => void>()
  const publish = (next: PushSnapshot) => {
    snapshot = next
    listeners.forEach((listener) => listener())
  }
  const remember = (history: Set<string>, key: string) => {
    if (history.has(key)) return false
    history.add(key)
    if (history.size > 100) history.delete(history.values().next().value!)
    return true
  }
  const parse = (message: PushMessage) => {
    const target = parsePushTarget(message.data, message.notification?.title)
    if (!target) return null
    const key =
      typeof message.messageId === 'string' &&
      message.messageId.length > 0 &&
      message.messageId.length <= 256
        ? `sdk:${message.messageId}`
        : target.type === 'SERVICE_NOTICE'
          ? `notice:${target.targetId}`
          : `notification:${target.notificationId}`
    return { target, key }
  }
  const open = ({ target, key }: Banner) => {
    if (!remember(opened, key)) return
    const isNew = remember(received, key)
    sequence += 1
    publish({
      receivedRevision: snapshot.receivedRevision + (isNew ? 1 : 0),
      receivedNoticeRevision:
        snapshot.receivedNoticeRevision +
        (isNew && target.type === 'SERVICE_NOTICE' ? 1 : 0),
      pending: { deliveryId: `push-${Date.now()}-${sequence}`, target },
      banner: null,
    })
  }
  return {
    getSnapshot: () => snapshot,
    getGeneration: () => generation,
    getOpenRevision: () => sequence,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    receive: (message: PushMessage) => {
      const record = parse(message)
      if (!record || !remember(received, record.key)) return
      const receivedRevision = snapshot.receivedRevision + 1
      const receiptGeneration = generation
      const receiptActivity = activityRevision
      const receiptOpenRevision = sequence
      publish({
        ...snapshot,
        receivedRevision,
        receivedNoticeRevision:
          snapshot.receivedNoticeRevision +
          (record.target.type === 'SERVICE_NOTICE' ? 1 : 0),
        banner: null,
      })
      // A permission lookup retains only sanitized metadata. Its result cannot revive stale UI.
      return () => {
        if (
          active &&
          generation === receiptGeneration &&
          activityRevision === receiptActivity &&
          sequence === receiptOpenRevision &&
          snapshot.receivedRevision === receivedRevision
        )
          publish({ ...snapshot, banner: record })
      }
    },
    open: (message: PushMessage) => {
      const record = parse(message)
      if (record) open(record)
    },
    tapBanner: () => {
      if (snapshot.banner && active) open(snapshot.banner)
    },
    dismissBanner: () => {
      if (snapshot.banner) publish({ ...snapshot, banner: null })
    },
    acknowledge: (deliveryId: string) => {
      if (snapshot.pending?.deliveryId === deliveryId)
        publish({ ...snapshot, pending: null })
    },
    setActive: (value: boolean) => {
      if (active !== value) activityRevision += 1
      active = value
      if (!value && snapshot.banner) publish({ ...snapshot, banner: null })
    },
    clear: () => {
      generation += 1
      // Keep bounded duplicate history so a late initial/open callback cannot restore a logged-out tap.
      publish({
        receivedRevision: 0,
        receivedNoticeRevision: 0,
        pending: null,
        banner: null,
      })
    },
  }
}

export const pushInbox = createPushInbox()
