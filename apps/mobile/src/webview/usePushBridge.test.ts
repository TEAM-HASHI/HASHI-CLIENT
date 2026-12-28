import { beforeEach, expect, it, vi } from 'vitest'
import { runInNewContext } from 'node:vm'
import type { WebView, WebViewMessageEvent } from 'react-native-webview'
import { PUSH_CHANNEL } from '@hashi/mobile-webview-protocol/push'
import { pushInbox } from '../features/notifications/pushInbox'
import { usePushBridge } from './usePushBridge'

const { cleanups } = vi.hoisted(() => ({ cleanups: [] as (() => void)[] }))
vi.mock('react', () => ({
  useCallback: (callback: unknown) => callback,
  useRef: (current: unknown) => ({ current }),
  useEffect: (effect: () => (() => void) | undefined) => {
    const stop = effect()
    if (stop) cleanups.push(stop)
  },
}))
const documentId = '0086ac93-d40d-44c1-8439-86e6b474cb92'
const nextDocumentId = '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'
const message = (id: number) => ({
  data: { notificationId: id, type: 'POINT_REWARDED' },
})
const request = (
  action = 'ready',
  overrides = {},
  url = 'https://app.example.test/',
) =>
  ({
    nativeEvent: {
      url,
      data: JSON.stringify({
        channel: PUSH_CHANNEL,
        documentId,
        action,
        ...overrides,
      }),
    },
  }) as WebViewMessageEvent
const useSetupBridge = () => {
  const events: Record<string, unknown>[] = []
  const window = {
    top: null as unknown,
    dispatchEvent: (event: { detail: Record<string, unknown> }) => {
      events.push(event.detail)
    },
  }
  window.top = window
  const injectJavaScript = (script: string) =>
    runInNewContext(script, {
      window,
      location: { origin: 'https://app.example.test' },
      CustomEvent: class {
        constructor(
          public type: string,
          public options: { detail: Record<string, unknown> },
        ) {}
        get detail() {
          return this.options.detail
        }
      },
    })
  const ref = { current: { injectJavaScript } as unknown as WebView | null }
  return { bridge: usePushBridge('https://app.example.test', ref), events, ref }
}
beforeEach(() => {
  cleanups.splice(0).forEach((stop) => stop())
  pushInbox.clear()
})

it('waits for ready then replays cold-start tap and pending receipt into that document', () => {
  pushInbox.open(message(100))
  const { bridge, events } = useSetupBridge()
  expect(events).toEqual([])
  bridge.onMessage(request())
  expect(events.map((event) => event.kind)).toEqual(['received', 'opened'])
  expect(events[1]).toMatchObject({
    documentId,
    target: { notificationId: 100, type: 'POINT_REWARDED', targetId: null },
  })
  bridge.onMessage(request('ready', { documentId: nextDocumentId }))
  expect(events.at(-1)).toMatchObject({
    kind: 'opened',
    documentId: nextDocumentId,
    deliveryId: events[1].deliveryId,
  })
})

it('only accepts ACK for the current document and current delivery', () => {
  const { bridge } = useSetupBridge()
  pushInbox.open(message(101))
  bridge.onMessage(request())
  const older = pushInbox.getSnapshot().pending!.deliveryId
  pushInbox.open(message(102))
  bridge.onMessage(request('ack', { deliveryId: older }))
  bridge.onMessage(
    request('ack', {
      documentId: nextDocumentId,
      deliveryId: pushInbox.getSnapshot().pending!.deliveryId,
    }),
  )
  expect(pushInbox.getSnapshot().pending?.target.notificationId).toBe(102)
  bridge.onMessage(
    request('ack', { deliveryId: pushInbox.getSnapshot().pending!.deliveryId }),
  )
  expect(pushInbox.getSnapshot().pending).toBeNull()
})

it('rejects malformed/external messages and cannot send to a replaced view before a new ready', () => {
  const { bridge, events, ref } = useSetupBridge()
  pushInbox.open(message(103))
  bridge.onMessage(request('ready', {}, 'https://evil.example.test'))
  bridge.onMessage(request('ready', { documentId: 'bad' }))
  expect(events).toEqual([])
  bridge.onMessage(request())
  ref.current = {
    injectJavaScript: () => {
      throw new Error('stale dispatch')
    },
  } as unknown as WebView
  pushInbox.open(message(104))
  expect(events).toHaveLength(2)
})

it('resets document bindings on loads and clears pending tap explicitly on logout', () => {
  const { bridge, events } = useSetupBridge()
  bridge.onMessage(request())
  bridge.reset()
  pushInbox.open(message(105))
  expect(events).toEqual([])
  bridge.onMessage(request())
  expect(events).toHaveLength(2)
  bridge.clearPending()
  bridge.onMessage(request())
  expect(pushInbox.getSnapshot().pending).toBeNull()
  expect(events).toHaveLength(2)
})

it('invalidates foreground receipt without opening or carrying raw payload', () => {
  const { bridge, events } = useSetupBridge()
  bridge.onMessage(request())
  pushInbox.receive({
    ...message(106),
    data: { ...message(106).data, body: 'private' },
  })
  expect(events).toEqual([
    { channel: PUSH_CHANNEL, documentId, kind: 'received' },
  ])
})

it('retains both receipt scopes before ready and replays a public notice tap only to its document', () => {
  pushInbox.receive(message(200))
  pushInbox.open({
    messageId: 'service-200',
    data: { type: 'SERVICE_NOTICE', targetId: '200' },
  })
  const { bridge, events } = useSetupBridge()
  bridge.onMessage(request())
  expect(events).toEqual([
    { channel: PUSH_CHANNEL, documentId, kind: 'received' },
    { channel: PUSH_CHANNEL, documentId, kind: 'received', scope: 'notice' },
    expect.objectContaining({
      documentId,
      kind: 'opened',
      target: { type: 'SERVICE_NOTICE', targetId: 200 },
    }),
  ])
  const deliveryId = pushInbox.getSnapshot().pending!.deliveryId
  bridge.onMessage(request('ack', { documentId: nextDocumentId, deliveryId }))
  expect(pushInbox.getSnapshot().pending).not.toBeNull()
  bridge.onMessage(request('ack', { deliveryId }))
  pushInbox.open({
    messageId: 'service-200',
    data: { type: 'SERVICE_NOTICE', targetId: '200' },
  })
  expect(pushInbox.getSnapshot().pending).toBeNull()
})
