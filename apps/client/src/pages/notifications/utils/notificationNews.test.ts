import { describe, expect, it } from 'vitest'

import {
  formatNotificationTime,
  getNotificationDestination,
} from '@/pages/notifications/utils/notificationNews'
import type { NewsNotificationTypes } from '@/pages/notifications/types'

const now = Date.parse('2026-11-24T00:00:00Z')
const base = {
  id: 'n-1',
  title: '예약 소식',
  description: '발송 당시 내용',
  createdAt: '2026-11-23T23:00:00Z',
  isRead: false,
}

describe('소식 알림 경과 시간', () => {
  it.each([
    [0, '방금 전'],
    [59_999, '방금 전'],
    [60_000, '1분 전'],
    [3_599_999, '59분 전'],
    [3_600_000, '1시간 전'],
    [86_399_999, '23시간 전'],
    [86_400_000, '1일 전'],
    [604_799_999, '6일 전'],
    [604_800_000, '2026.11.17'],
  ])('%i ms 경과 시 %s', (elapsed, expected) => {
    expect(
      formatNotificationTime(new Date(now - elapsed).toISOString(), now),
    ).toBe(expected)
  })
  it('7일 이상이면 UTC 날짜가 아닌 한국 날짜를 표시한다', () => {
    expect(formatNotificationTime('2026-11-01T15:30:00Z', now)).toBe(
      '2026.11.02',
    )
  })
  it('잘못된 날짜를 날짜처럼 표시하지 않는다', () => {
    expect(formatNotificationTime('not-a-date', now)).toBe('-')
    expect(formatNotificationTime(base.createdAt, Number.NaN)).toBe('-')
  })
  it('미래 시각은 음수로 표시하지 않는다', () => {
    expect(formatNotificationTime('2026-11-25T00:00:00Z', now)).toBe('방금 전')
  })
})

describe('소식 알림 선택 목적지', () => {
  it.each([
    'reservationRequested',
    'newTimeRequested',
    'reservationChecking',
    'feeRefunded',
    'reservationConfirmed',
    'visitReminder',
  ] as const)('%s는 예약 상세', (kind) => {
    expect(getNotificationDestination({ ...base, kind, targetId: 42 })).toEqual(
      { kind: 'reservationDetail', reservationId: '42' },
    )
  })
  it.each([
    'canceledByUser',
    'canceledByRestaurant',
    'paymentExpired',
  ] as const)('%s는 예약 취소 목록', (kind) => {
    expect(getNotificationDestination({ ...base, kind, targetId: 42 })).toEqual(
      { kind: 'canceledReservations' },
    )
  })
  it.each(['paymentRequested', 'paymentReminder'] as const)(
    '%s는 현재 입금 상태와 기한을 사용한다',
    (kind) => {
      const n: NewsNotificationTypes = { ...base, kind, targetId: 42 }
      expect(
        getNotificationDestination(n, {
          reservationStatus: 'AWAITING_PAYMENT',
          paymentDeadline: '2026-12-13T12:00:00Z',
          now: Date.parse('2026-12-13T11:00:00Z'),
        }),
      ).toEqual({ kind: 'paymentInfo', reservationId: '42' })
      for (const reservationStatus of ['CONFIRMED', 'VISITED'])
        expect(getNotificationDestination(n, { reservationStatus })).toEqual({
          kind: 'reservationDetail',
          reservationId: '42',
        })
      expect(
        getNotificationDestination(n, { reservationStatus: 'CANCELED' }),
      ).toEqual({ kind: 'canceledReservations' })
      expect(
        getNotificationDestination(n, {
          reservationStatus: 'AWAITING_PAYMENT',
          paymentDeadline: '2026-12-13T12:00:00Z',
          now: Date.parse('2026-12-13T12:00:00Z'),
        }),
      ).toEqual({ kind: 'reservationDetail', reservationId: '42' })
    },
  )
  it('대안 예약 실패는 실패 결과 화면', () => {
    expect(
      getNotificationDestination({
        ...base,
        kind: 'alternativeReservationUnavailable',
        targetId: 42,
      }),
    ).toEqual({ kind: 'reservationFailure', reservationId: '42' })
  })
  it('예약 실패는 대안 화면 계약을 유지한다', () => {
    expect(
      getNotificationDestination({
        ...base,
        kind: 'reservationUnavailable',
        targetId: 42,
      }),
    ).toEqual({ kind: 'reservationAlternatives', reservationId: '42' })
  })
  it('리뷰 가능 여부와 현재 식당을 사용한다', () => {
    const n: NewsNotificationTypes = {
      ...base,
      kind: 'reviewRequested',
      targetId: 42,
    }
    expect(
      getNotificationDestination(n, { reviewable: true, restaurantId: 7 }),
    ).toEqual({ kind: 'reviewWrite', restaurantId: '7', reservationId: '42' })
    expect(
      getNotificationDestination(n, { reviewable: false, restaurantId: 7 }),
    ).toEqual({ kind: 'reservationDetail', reservationId: '42' })
  })
  it('포인트는 대상 ID 없이 마이페이지', () => {
    expect(
      getNotificationDestination({
        ...base,
        kind: 'pointsGranted',
        targetId: null,
      }),
    ).toEqual({ kind: 'mypage' })
  })
})
