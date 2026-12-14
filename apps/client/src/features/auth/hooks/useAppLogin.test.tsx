import '@testing-library/jest-dom/vitest'
import { APPLE_LOGIN_ACTION } from '@hashi/mobile-webview-protocol/auth'
import { showToast } from '@hashi/hds-ui'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import { ROUTES } from '@/app/router/path'
import { AuthOnlyRoute } from '@/app/router/RouteGuards'
import { requestAppWebViewSession } from '@/features/auth/api/appWebViewSession'
import { useAppLogin } from '@/features/auth/hooks/useAppLogin'
import { supportsAppAppleOnboarding } from '@/shared/auth/appAuthChannel'
import {
  clearAuthSession,
  getAccessToken,
  getAuthSessionStatus,
} from '@/shared/auth/authSession'

vi.mock('@/features/auth/api/appWebViewSession', () => ({
  requestAppWebViewSession: vi.fn(),
}))
vi.mock('@hashi/hds-ui', () => ({ showToast: vi.fn() }))
vi.mock('@/shared/auth/appAuthChannel', () => ({
  supportsAppAppleOnboarding: vi.fn(),
}))

const Login = ({ action }: { action: 'login' | typeof APPLE_LOGIN_ACTION }) => {
  const login = useAppLogin()
  return <button onClick={() => login(action)}>로그인</button>
}

const renderLogin = (action: 'login' | typeof APPLE_LOGIN_ACTION) =>
  render(
    <MemoryRouter initialEntries={[ROUTES.loginRequired]}>
      <Routes>
        <Route path={ROUTES.home} element={<h1>홈</h1>} />
        <Route
          path={ROUTES.loginRequired}
          element={<Login action={action} />}
        />
        <Route element={<AuthOnlyRoute />}>
          <Route path={ROUTES.profileNew} element={<h1>프로필 생성</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )

afterEach(() => {
  cleanup()
  clearAuthSession()
  vi.resetAllMocks()
})

it('opens the existing onboarding route without an authenticated session for a new Apple user', async () => {
  vi.mocked(supportsAppAppleOnboarding).mockReturnValue(true)
  vi.mocked(requestAppWebViewSession).mockResolvedValue({
    status: 'unregistered',
  })
  renderLogin(APPLE_LOGIN_ACTION)
  fireEvent.click(screen.getByRole('button', { name: '로그인' }))

  expect(
    await screen.findByRole('heading', { name: '프로필 생성' }),
  ).toBeVisible()
  expect(getAuthSessionStatus()).toBe('onboarding')
  expect(getAccessToken()).toBeUndefined()
})

it('offers an app update instead of opening an unusable form on an older QA build', async () => {
  vi.mocked(supportsAppAppleOnboarding).mockReturnValue(false)
  vi.mocked(requestAppWebViewSession).mockResolvedValue({
    status: 'unregistered',
  })
  renderLogin(APPLE_LOGIN_ACTION)
  fireEvent.click(screen.getByRole('button', { name: '로그인' }))
  await waitFor(() =>
    expect(showToast).toHaveBeenCalledWith({
      children: expect.stringContaining('업데이트'),
    }),
  )
  expect(getAuthSessionStatus()).toBe('unauthenticated')
  expect(
    screen.queryByRole('heading', { name: '프로필 생성' }),
  ).not.toBeInTheDocument()
})

it('still signs in an existing Apple member on an older QA build', async () => {
  vi.mocked(supportsAppAppleOnboarding).mockReturnValue(false)
  vi.mocked(requestAppWebViewSession).mockResolvedValue({
    status: 'authenticated',
    accessToken: 'web-access',
    subjectId: 42,
  })
  renderLogin(APPLE_LOGIN_ACTION)
  fireEvent.click(screen.getByRole('button', { name: '로그인' }))
  expect(await screen.findByRole('heading', { name: '홈' })).toBeVisible()
  expect(getAuthSessionStatus()).toBe('authenticated')
  expect(getAccessToken()).toBe('web-access')
  expect(showToast).not.toHaveBeenCalled()
})

it('keeps the existing web signup notice for an unregistered Kakao app user', async () => {
  vi.mocked(requestAppWebViewSession).mockResolvedValue({
    status: 'unregistered',
  })
  renderLogin('login')
  fireEvent.click(screen.getByRole('button', { name: '로그인' }))

  await waitFor(() =>
    expect(showToast).toHaveBeenCalledWith({
      children: '웹에서 회원가입을 완료한 뒤 다시 로그인해주세요.',
    }),
  )
  expect(getAuthSessionStatus()).toBe('unauthenticated')
  expect(
    screen.queryByRole('heading', { name: '프로필 생성' }),
  ).not.toBeInTheDocument()
})
