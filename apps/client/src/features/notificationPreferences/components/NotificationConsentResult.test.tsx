import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NotificationConsentResult } from '@/features/notificationPreferences/components/NotificationConsentResult'
afterEach(cleanup)
it('동의 시 한국 시간의 당일 날짜를 보여준다', () => {
  render(
    <NotificationConsentResult
      result="granted"
      now={Date.parse('2026-11-30T15:30:00Z')}
      onClose={vi.fn()}
    />,
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Hashi 알림 수신에 동의했어요.',
  )
  expect(screen.getByText('2026년 12월 1일')).toBeVisible()
})
it('거절 시 날짜 대신 설정 변경 안내를 보여준다', () => {
  render(
    <NotificationConsentResult
      result="denied"
      now={Date.now()}
      onClose={vi.fn()}
    />,
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Hashi 알림 수신을 거부했어요.',
  )
  expect(screen.getByText('설정에서 언제든 바꿀 수 있어요')).toBeVisible()
})
