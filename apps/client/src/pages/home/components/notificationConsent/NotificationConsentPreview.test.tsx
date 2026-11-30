import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { NotificationConsentPreview } from '@/pages/home/components/notificationConsent/NotificationConsentPreview'
afterEach(cleanup)
const setup = (query: string) =>
  render(
    <MemoryRouter initialEntries={['/' + query]}>
      <NotificationConsentPreview />
    </MemoryRouter>,
  )
it('일반 홈에서는 동의 모달을 자동 표시하지 않는다', () => {
  setup('')
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
})
it('명시적 동의 검수에서 수락 후 결과를 보여준다', () => {
  setup('?previewNotificationConsent=granted')
  fireEvent.click(screen.getByRole('button', { name: '받을게요' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('동의했어요')
})
it('권한창 미선택은 거부 토스트 없이 홈으로 돌아간다', () => {
  setup('?previewNotificationConsent=dismissed')
  fireEvent.click(screen.getByRole('button', { name: '받을게요' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
it('광고 동의를 체크해도 괜찮아요는 수신 거부 안내를 표시한다', () => {
  setup('?previewNotificationConsent=granted')
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: '괜찮아요' }))
  expect(screen.getByRole('status')).toHaveTextContent('거부했어요')
})
