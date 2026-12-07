import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NotificationConsentDialog } from '@/features/notificationPreferences/components/NotificationConsentDialog'
afterEach(cleanup)
it('광고 수신 동의는 기본 미선택이고 거절할 때 동의를 전달하지 않는다', () => {
  const onAccept = vi.fn(),
    onDecline = vi.fn()
  render(
    <NotificationConsentDialog
      open
      onAccept={onAccept}
      onDecline={onDecline}
    />,
  )
  const checkbox = screen.getByRole('checkbox', {
    name: '(선택) 광고성 정보 앱 푸시 수신 동의',
  })
  expect(checkbox).not.toBeChecked()
  fireEvent.click(checkbox)
  fireEvent.click(screen.getByRole('button', { name: '괜찮아요' }))
  expect(onDecline).toHaveBeenCalledWith()
  expect(onAccept).not.toHaveBeenCalled()
})
it.each([false, true])('받을게요는 광고 동의 선택 %s를 전달한다', (checked) => {
  const onAccept = vi.fn()
  render(
    <NotificationConsentDialog open onAccept={onAccept} onDecline={vi.fn()} />,
  )
  if (checked) fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: '받을게요' }))
  expect(onAccept).toHaveBeenCalledWith(checked)
})
it('Escape로 최초 동의 창을 닫지 않는다', () => {
  render(
    <NotificationConsentDialog open onAccept={vi.fn()} onDecline={vi.fn()} />,
  )
  fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
  expect(screen.getByRole('alertdialog')).toBeVisible()
})
