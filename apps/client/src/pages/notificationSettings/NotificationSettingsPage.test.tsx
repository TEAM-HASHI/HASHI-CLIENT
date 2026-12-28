import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NotificationSettingsPage } from '@/pages/notificationSettings/NotificationSettingsPage'
import { getNotificationSettings } from '@/features/notificationPreferences/api/getNotificationSettings'
import { updateNotificationSettings } from '@/features/notificationPreferences/api/updateNotificationSettings'
import { isHashiApp } from '@/shared/auth/appAuthChannel'
import {
  requestNotificationDevice,
  hasNativeNotifications,
} from '@/shared/notifications/nativeNotifications'

vi.mock(
  '@/features/notificationPreferences/api/getNotificationSettings',
  () => ({ getNotificationSettings: vi.fn() }),
)
vi.mock(
  '@/features/notificationPreferences/api/updateNotificationSettings',
  () => ({ updateNotificationSettings: vi.fn() }),
)
vi.mock('@/shared/notifications/nativeNotifications', () => ({
  hasNativeNotifications: vi.fn(),
  requestNotificationDevice: vi.fn(),
}))
vi.mock('@/shared/auth/appAuthChannel', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/auth/appAuthChannel')>()),
  isHashiApp: vi.fn(),
}))
const createDeferred = <T,>() => {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}
const device = {
  installationId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
  platform: 'IOS' as const,
  permission: 'denied' as const,
  canAskAgain: false,
  configured: true,
  tokenAvailable: false,
  registered: true,
}
const setup = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      <MemoryRouter>
        <NotificationSettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(isHashiApp).mockReturnValue(true)
  vi.mocked(hasNativeNotifications).mockReturnValue(true)
  vi.mocked(requestNotificationDevice).mockResolvedValue(device)
  vi.mocked(getNotificationSettings).mockResolvedValue({
    pushEnabled: true,
    marketingConsent: false,
  })
  vi.mocked(updateNotificationSettings).mockImplementation(
    async (_id, body) => body,
  )
})
afterEach(cleanup)

it.each(['undetermined', 'denied'] as const)(
  '미요청 또는 재요청 가능한 %s 권한은 설정에서 OS 허용을 요청한다',
  async (permission) => {
    const initial = {
      ...device,
      permission,
      canAskAgain: true,
      consentCompleted: true,
    }
    vi.mocked(requestNotificationDevice).mockImplementation(async (action) =>
      action === 'request-permission'
        ? { ...initial, permission: 'granted', tokenAvailable: true }
        : initial,
    )
    setup()
    fireEvent.click(
      await screen.findByRole('button', { name: '휴대폰 알림 허용' }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: '휴대폰 알림 허용' }),
      ).not.toBeInTheDocument(),
    )
    expect(requestNotificationDevice).toHaveBeenCalledWith('request-permission')
    expect(requestNotificationDevice).not.toHaveBeenCalledWith('open-settings')
    expect(requestNotificationDevice).not.toHaveBeenCalledWith(
      'complete-consent',
    )
    expect(updateNotificationSettings).not.toHaveBeenCalled()
    expect(
      screen.getByRole('switch', { name: '광고성 정보 수신 동의' }),
    ).not.toBeChecked()
  },
)

it('설정에서 OS 권한 요청 실패 후 입력 설정을 바꾸지 않고 다시 요청한다', async () => {
  const initial = {
    ...device,
    permission: 'undetermined' as const,
    canAskAgain: true,
  }
  let attempts = 0
  vi.mocked(requestNotificationDevice).mockImplementation(async (action) => {
    if (action !== 'request-permission') return initial
    if (attempts++ === 0) throw new Error('permission unavailable')
    return { ...initial, permission: 'granted', tokenAvailable: true }
  })
  setup()
  fireEvent.click(
    await screen.findByRole('button', { name: '휴대폰 알림 허용' }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '알림 권한을 요청하지 못했어요',
  )
  fireEvent.click(screen.getByRole('button', { name: '휴대폰 알림 허용' }))
  await waitFor(() =>
    expect(
      screen.queryByText('휴대폰 알림이 꺼져 있어요.'),
    ).not.toBeInTheDocument(),
  )
  expect(attempts).toBe(2)
  expect(updateNotificationSettings).not.toHaveBeenCalled()
})

it('서버 설정을 조회하기 전에는 임의의 초기 토글을 표시하지 않는다', async () => {
  const pending = createDeferred<{
    pushEnabled: boolean
    marketingConsent: boolean
  }>()
  vi.mocked(getNotificationSettings).mockReturnValue(pending.promise)
  setup()
  expect(
    screen.queryByRole('switch', { name: '전체 알림' }),
  ).not.toBeInTheDocument()
  pending.resolve({ pushEnabled: false, marketingConsent: true })
  expect(
    await screen.findByRole('switch', { name: '전체 알림' }),
  ).not.toBeChecked()
  expect(
    screen.getByRole('switch', { name: '광고성 정보 수신 동의' }),
  ).toBeChecked()
})

it('전체 알림을 꺼도 광고 동의는 유지되고 OS 권한과 별도로 저장한다', async () => {
  vi.mocked(getNotificationSettings).mockResolvedValue({
    pushEnabled: true,
    marketingConsent: true,
  })
  setup()
  fireEvent.click(await screen.findByRole('switch', { name: '전체 알림' }))
  await waitFor(() =>
    expect(screen.getByRole('switch', { name: '전체 알림' })).not.toBeChecked(),
  )
  expect(
    screen.getByRole('switch', { name: '광고성 정보 수신 동의' }),
  ).toBeChecked()
  expect(updateNotificationSettings).toHaveBeenCalledWith(
    device.installationId,
    { pushEnabled: false, marketingConsent: true },
  )
  expect(requestNotificationDevice).not.toHaveBeenCalledWith(
    'request-permission',
  )
})

it('저장 중 연속 입력을 막고 실패하면 기존 값을 유지하고 재시도한다', async () => {
  const pending = createDeferred<{
    pushEnabled: boolean
    marketingConsent: boolean
  }>()
  vi.mocked(updateNotificationSettings).mockReturnValueOnce(pending.promise)
  setup()
  const toggle = await screen.findByRole('switch', {
    name: '광고성 정보 수신 동의',
  })
  fireEvent.click(toggle)
  fireEvent.click(toggle)
  await waitFor(() =>
    expect(updateNotificationSettings).toHaveBeenCalledTimes(1),
  )
  expect(toggle).toBeDisabled()
  pending.reject(new Error('offline'))
  expect(await screen.findByRole('alert')).toHaveTextContent('저장')
  expect(toggle).not.toBeChecked()
  fireEvent.click(screen.getByRole('button', { name: '다시 저장' }))
  await waitFor(() => expect(toggle).toBeChecked())
})

it('조회 실패는 빈 설정으로 처리하지 않고 재시도한다', async () => {
  vi.mocked(getNotificationSettings).mockRejectedValueOnce(new Error('offline'))
  setup()
  fireEvent.click(await screen.findByRole('button', { name: '다시 불러오기' }))
  expect(await screen.findByRole('switch', { name: '전체 알림' })).toBeChecked()
})

it('일반 브라우저는 가짜 설치 ID와 저장 가능한 토글을 만들지 않는다', async () => {
  vi.mocked(isHashiApp).mockReturnValue(false)
  vi.mocked(hasNativeNotifications).mockReturnValue(false)
  setup()
  expect(
    screen.getByRole('heading', {
      name: '알림 설정은 Hashi 앱에서 변경할 수 있어요.',
    }),
  ).toBeVisible()
  expect(
    screen.queryByRole('switch', { name: '전체 알림' }),
  ).not.toBeInTheDocument()
  expect(getNotificationSettings).not.toHaveBeenCalled()
})

it('비회원 직접 진입의 뒤로가기는 홈으로 이동한다', () => {
  vi.mocked(isHashiApp).mockReturnValue(false)
  vi.mocked(hasNativeNotifications).mockReturnValue(false)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/notification-settings']}>
        <Routes>
          <Route
            path="/notification-settings"
            element={<NotificationSettingsPage />}
          />
          <Route path="/" element={<p>홈 도착</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
  expect(screen.getByText('홈 도착')).toBeVisible()
})

it('휴대폰 설정 열기 실패를 안내하고 다시 열 수 있다', async () => {
  vi.mocked(requestNotificationDevice).mockImplementation(async (action) => {
    if (action === 'open-settings') throw new Error('settings unavailable')
    return device
  })
  setup()
  fireEvent.click(
    await screen.findByRole('button', { name: '휴대폰 알림 설정 열기' }),
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(
    '휴대폰 설정을 열지 못했어요',
  )
  expect(screen.getByRole('switch', { name: '전체 알림' })).toBeEnabled()
})

it('앱 복귀 이벤트에서 권한을 다시 읽고 켜진 휴대폰 안내를 갱신한다', async () => {
  setup()
  expect(
    await screen.findByRole('button', { name: '휴대폰 알림 설정 열기' }),
  ).toBeVisible()
  vi.mocked(requestNotificationDevice).mockResolvedValue({
    ...device,
    permission: 'granted',
  })
  window.dispatchEvent(new Event('hashi:notification-state-changed'))
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: '휴대폰 알림 설정 열기' }),
    ).not.toBeInTheDocument(),
  )
  expect(updateNotificationSettings).not.toHaveBeenCalled()
})

it('저장 중 재진입한 조회의 늦은 응답이 저장 결과를 덮어쓰지 않는다', async () => {
  const put = createDeferred<{
    pushEnabled: boolean
    marketingConsent: boolean
  }>()
  const staleGet = createDeferred<{
    pushEnabled: boolean
    marketingConsent: boolean
  }>()
  vi.mocked(updateNotificationSettings).mockReturnValueOnce(put.promise)
  vi.mocked(getNotificationSettings)
    .mockResolvedValueOnce({ pushEnabled: true, marketingConsent: false })
    .mockReturnValueOnce(staleGet.promise)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const page = (show: boolean) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{show && <NotificationSettingsPage />}</MemoryRouter>
    </QueryClientProvider>
  )
  const view = render(page(true))
  fireEvent.click(
    await screen.findByRole('switch', { name: '광고성 정보 수신 동의' }),
  )
  await waitFor(() => expect(updateNotificationSettings).toHaveBeenCalledOnce())
  view.rerender(page(false))
  view.rerender(page(true))
  await waitFor(() => expect(getNotificationSettings).toHaveBeenCalledTimes(2))
  put.resolve({ pushEnabled: true, marketingConsent: true })
  await waitFor(() =>
    expect(
      screen.getByRole('switch', { name: '광고성 정보 수신 동의' }),
    ).toBeChecked(),
  )
  staleGet.resolve({ pushEnabled: true, marketingConsent: false })
  await staleGet.promise
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(
    screen.getByRole('switch', { name: '광고성 정보 수신 동의' }),
  ).toBeChecked()
})
