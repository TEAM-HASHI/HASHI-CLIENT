import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { PUSH_CHANNEL } from '@hashi/mobile-webview-protocol/push'
import {
  connectNativePush,
  acknowledgeNativePush,
  isCurrentNativePushDelivery,
} from '@/shared/notifications/nativePush'
const postMessage = vi.fn()
beforeEach(() => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'HASHIApp/1 HASHIPush/1',
  )
  vi.stubGlobal('ReactNativeWebView', { postMessage })
  postMessage.mockClear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
it('일반 브라우저는 네이티브 메시지를 보내지 않는다', () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('browser')
  const dispose = connectNativePush(vi.fn())
  acknowledgeNativePush('fcm:1')
  expect(postMessage).not.toHaveBeenCalled()
  dispose()
})
it('준비 상태를 보내고 현재 문서의 유효 이벤트만 전달한다', () => {
  const onEvent = vi.fn()
  const dispose = connectNativePush(onEvent)
  const ready = JSON.parse(postMessage.mock.calls[0][0])
  expect(ready.action).toBe('ready')
  const emit = (detail: unknown) =>
    window.dispatchEvent(new CustomEvent(PUSH_CHANNEL, { detail }))
  emit({ ...ready, kind: 'received', documentId: 'another' })
  emit({
    ...ready,
    kind: 'opened',
    deliveryId: 'm1',
    target: { notificationId: 1, type: 'UNKNOWN' },
  })
  expect(onEvent).not.toHaveBeenCalled()
  emit({
    ...ready,
    kind: 'opened',
    deliveryId: 'm1',
    target: {
      notificationId: 1,
      type: 'POINT_REWARDED',
      targetId: null,
      url: 'https://untrusted.test',
    },
  })
  expect(onEvent).toHaveBeenCalledWith({
    channel: PUSH_CHANNEL,
    documentId: ready.documentId,
    kind: 'opened',
    deliveryId: 'm1',
    target: { notificationId: 1, type: 'POINT_REWARDED', targetId: null },
  })
  acknowledgeNativePush('m1')
  expect(JSON.parse(postMessage.mock.calls.at(-1)![0])).toEqual({
    ...ready,
    action: 'ack',
    deliveryId: 'm1',
  })
  dispose()
  emit({ ...ready, kind: 'received' })
  expect(onEvent).toHaveBeenCalledTimes(1)
})

it('이전 클릭의 ACK는 새로 보류한 클릭을 지우지 않는다', () => {
  const dispose = connectNativePush(vi.fn())
  const ready = JSON.parse(postMessage.mock.calls[0][0])
  const open = (deliveryId: string) =>
    window.dispatchEvent(
      new CustomEvent(PUSH_CHANNEL, {
        detail: {
          ...ready,
          kind: 'opened',
          deliveryId,
          target: { notificationId: 1, type: 'POINT_REWARDED', targetId: null },
        },
      }),
    )
  open('old')
  open('latest')
  acknowledgeNativePush('old')
  expect(isCurrentNativePushDelivery('old')).toBe(false)
  expect(isCurrentNativePushDelivery('latest')).toBe(true)
  acknowledgeNativePush('latest')
  expect(isCurrentNativePushDelivery('latest')).toBe(false)
  dispose()
})
