import { ToastRegion, toastQueue } from '@hashi/hds-ui'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ReservationPaymentInfoCard } from '@/pages/reservationPaymentInfo/ReservationPaymentInfoCard'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'
import { copyTextToClipboard } from '@/shared/utils'

vi.mock('@/shared/utils/clipboard', () => ({
  copyTextToClipboard: vi.fn(),
}))

const account = {
  bankName: '테스트 은행',
  accountNumber: ' 000-000-0000 ',
  accountHolder: '테스트 예금주',
}

const renderCard = (paymentAccount = account) =>
  render(
    <>
      <ReservationPaymentInfoCard
        deadline={Number.NaN}
        reservation={{ amount: 4000, depositAccount: paymentAccount }}
      />
      <ToastRegion />
    </>,
  )

afterEach(() => {
  cleanup()
  clearAuthSession()
  toastQueue.clear()
  vi.mocked(copyTextToClipboard).mockReset()
})

it.each([
  ['2026-11-07T15:00:00Z', '11월 8일 오전 12시까지'],
  ['2026-11-08T03:05:00Z', '11월 8일 오후 12시 5분까지'],
])('입금 기한 %s를 서울 시각 %s로 표시한다', (deadline, expected) => {
  render(
    <ReservationPaymentInfoCard
      deadline={Date.parse(deadline)}
      reservation={{}}
    />,
  )

  expect(screen.getByText(expected)).toBeVisible()
})

describe('ReservationPaymentInfoCard 입금 계좌 복사', () => {
  it('keeps the fee visible but hides deposit details and copying for review', () => {
    startAuthenticatedSession('review-access', 42, true)
    renderCard()
    expect(screen.getByText('4,000원')).toBeVisible()
    expect(screen.getByText('이 심사 계정은 조회만 가능합니다.')).toBeVisible()
    expect(
      screen.queryByText('테스트 은행 000-000-0000'),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('테스트 예금주')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '계좌번호 복사' }),
    ).not.toBeInTheDocument()
    expect(copyTextToClipboard).not.toHaveBeenCalled()
  })

  it('hides deposit details when the displayed session changes to review', () => {
    startAuthenticatedSession('member-access', 1)
    renderCard()
    expect(screen.getByRole('button', { name: '계좌번호 복사' })).toBeVisible()

    act(() => startAuthenticatedSession('review-access', 42, true))

    expect(screen.getByText('이 심사 계정은 조회만 가능합니다.')).toBeVisible()
    expect(screen.queryByRole('button', { name: '계좌번호 복사' })).toBeNull()
    expect(screen.queryByText('테스트 은행 000-000-0000')).toBeNull()
  })

  it('은행명과 예금주를 제외한 계좌번호만 복사하고 성공 토스트를 띄운다', async () => {
    vi.mocked(copyTextToClipboard).mockResolvedValue(true)
    renderCard()

    expect(screen.getByText('테스트 은행 000-000-0000')).toBeVisible()
    expect(screen.getByText('테스트 예금주')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '계좌번호 복사' }))

    expect(copyTextToClipboard).toHaveBeenCalledWith('000-000-0000')
    expect(await screen.findByText('계좌번호를 복사했어요')).toBeVisible()
  })

  it('복사가 실패하면 성공 메시지 대신 재시도 안내를 표시한다', async () => {
    vi.mocked(copyTextToClipboard).mockResolvedValue(false)
    renderCard()

    fireEvent.click(screen.getByRole('button', { name: '계좌번호 복사' }))

    expect(
      await screen.findByText(
        '계좌번호를 복사하지 못했어요. 다시 시도해 주세요.',
      ),
    ).toBeVisible()
    expect(screen.queryByText('계좌번호를 복사했어요')).not.toBeInTheDocument()
  })

  it('계좌번호가 비어 있으면 복사 버튼을 표시하지 않는다', () => {
    renderCard({ ...account, accountNumber: ' ' })

    expect(
      screen.queryByRole('button', { name: '계좌번호 복사' }),
    ).not.toBeInTheDocument()
    expect(copyTextToClipboard).not.toHaveBeenCalled()
  })
})
