import type { createPushInbox } from './pushInbox'

type Message = { data?: unknown; messageId?: unknown }
export interface PushEventSource {
  onMessage: (listener: (message: Message) => void) => () => void
  onOpened: (listener: (message: Message) => void) => () => void
  getInitial: () => Promise<Message | null>
  readPermission: () => Promise<{ status: string }>
}

export const subscribePushEvents = (
  source: PushEventSource,
  inbox: ReturnType<typeof createPushInbox>,
) => {
  let active = true
  const generation = inbox.getGeneration()
  const openRevision = inbox.getOpenRevision()
  const stopMessage = source.onMessage((message) => {
    if (!active) return
    const offerBanner = inbox.receive(message)
    if (!offerBanner) return
    void source
      .readPermission()
      .then((permission) => {
        if (active && permission.status === 'granted') offerBanner()
      })
      .catch(() => undefined)
  })
  const stopOpened = source.onOpened((message) => {
    if (active) inbox.open(message)
  })
  void source
    .getInitial()
    .then((message) => {
      if (
        active &&
        message &&
        inbox.getGeneration() === generation &&
        inbox.getOpenRevision() === openRevision
      )
        inbox.open(message)
    })
    .catch(() => undefined)
  return () => {
    active = false
    stopMessage()
    stopOpened()
  }
}
