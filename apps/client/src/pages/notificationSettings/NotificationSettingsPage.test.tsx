import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it } from 'vitest'
import { NotificationSettingsPage } from '@/pages/notificationSettings/NotificationSettingsPage'
afterEach(cleanup)
const setup = () =>
  render(
    <MemoryRouter>
      <NotificationSettingsPage />
    </MemoryRouter>,
  )
it('전체 알림은 ON, 광고 동의는 OFF로 시작한다', () => {
  setup()
  expect(screen.getByRole('switch', { name: '전체 알림' })).toBeChecked()
  expect(
    screen.getByRole('switch', { name: '광고성 정보 수신 동의' }),
  ).not.toBeChecked()
})
it('전체 알림을 꺼도 광고 동의는 유지되고 독립적으로 변경할 수 있다', () => {
  setup()
  const all = screen.getByRole('switch', { name: '전체 알림' })
  const ads = screen.getByRole('switch', { name: '광고성 정보 수신 동의' })
  fireEvent.click(ads)
  fireEvent.click(all)
  expect(all).not.toBeChecked()
  expect(ads).toBeChecked()
  expect(ads).toBeEnabled()
  fireEvent.click(ads)
  fireEvent.click(all)
  expect(all).toBeChecked()
  expect(ads).not.toBeChecked()
})

it('비회원이 직접 진입한 화면의 뒤로가기는 홈으로 이동한다', () => {
  render(
    <MemoryRouter initialEntries={['/notification-settings']}>
      <Routes>
        <Route
          path="/notification-settings"
          element={<NotificationSettingsPage />}
        />
        <Route path="/" element={<p>홈 도착</p>} />
        <Route path="/mypage" element={<p>회원 전용 마이페이지</p>} />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
  expect(screen.getByText('홈 도착')).toBeVisible()
})
