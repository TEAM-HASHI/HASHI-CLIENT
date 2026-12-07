import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { NotificationConsentPreview } from '@/pages/home/components/notificationConsent/NotificationConsentPreview'
import type { NotificationPermissionResult } from '@/features/notificationPreferences/components/NotificationConsentResult'
afterEach(cleanup)
const setup = (permissionResult: NotificationPermissionResult) =>
  render(<NotificationConsentPreview permissionResult={permissionResult} />)
it('명시적 동의 검수에서 수락 후 결과를 보여준다', () => {
  setup('granted')
  fireEvent.click(screen.getByRole('button', { name: '받을게요' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('동의했어요')
})
it('권한창 미선택은 거부 토스트 없이 홈으로 돌아간다', () => {
  setup('dismissed')
  fireEvent.click(screen.getByRole('button', { name: '받을게요' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
it('광고 동의를 체크해도 괜찮아요는 수신 거부 안내를 표시한다', () => {
  setup('granted')
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: '괜찮아요' }))
  expect(screen.getByRole('status')).toHaveTextContent('거부했어요')
})
it('호출부에서 전달한 권한 거절 결과를 보여준다', () => {
  setup('denied')
  fireEvent.click(screen.getByRole('button', { name: '받을게요' }))
  expect(screen.getByRole('status')).toHaveTextContent('거부했어요')
})
