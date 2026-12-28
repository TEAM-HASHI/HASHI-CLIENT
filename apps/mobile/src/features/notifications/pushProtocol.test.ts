import { expect, it } from 'vitest'
import {
  parsePushTarget,
  parseWebPushMessage,
} from '@hashi/mobile-webview-protocol/push'

it('FCM의 문자열 ID를 제한된 소식 타입과 숫자 대상으로 변환한다', () => {
  expect(
    parsePushTarget({
      notificationId: '12',
      type: 'PAYMENT_REQUESTED',
      targetId: '34',
      url: 'https://untrusted.test',
    }),
  ).toEqual({ notificationId: 12, type: 'PAYMENT_REQUESTED', targetId: 34 })
  expect(
    parsePushTarget({ notificationId: '12', type: 'POINT_REWARDED' }),
  ).toEqual({ notificationId: 12, type: 'POINT_REWARDED', targetId: null })
})
it.each([
  { notificationId: '0', type: 'POINT_REWARDED' },
  { notificationId: '1e2', type: 'POINT_REWARDED' },
  { notificationId: '9007199254740992', type: 'POINT_REWARDED' },
  { notificationId: '1', type: 'UNKNOWN' },
  { notificationId: '1', type: 'PAYMENT_REQUESTED' },
])('잘못된 ID/유형/대상을 거부한다', (value) => {
  expect(parsePushTarget(value)).toBeNull()
})
it('ready/ack는 올바른 문서 ID와 전달 ID만 받는다', () => {
  const base = {
    channel: 'hashi:push:v1',
    documentId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
  }
  expect(parseWebPushMessage({ ...base, action: 'ready' })).toEqual({
    ...base,
    action: 'ready',
  })
  expect(
    parseWebPushMessage({ ...base, action: 'ack', deliveryId: 'fcm:1' }),
  ).toEqual({ ...base, action: 'ack', deliveryId: 'fcm:1' })
  expect(parseWebPushMessage({ ...base, action: 'ack' })).toBeNull()
  expect(
    parseWebPushMessage({ ...base, action: 'ready', documentId: 'old' }),
  ).toBeNull()
})

it('공지 푸시는 notificationId 없이 공지 ID만 전달한다', () => {
  expect(
    parsePushTarget({
      type: 'SERVICE_NOTICE',
      targetId: '42',
      body: 'private',
    }),
  ).toEqual({ type: 'SERVICE_NOTICE', targetId: 42 })
})

it.each(['0', '-1', '1e2', '9007199254740992', null, undefined])(
  '공지의 잘못된 대상 %s를 거부한다',
  (targetId) => {
    expect(parsePushTarget({ type: 'SERVICE_NOTICE', targetId })).toBeNull()
  },
)
