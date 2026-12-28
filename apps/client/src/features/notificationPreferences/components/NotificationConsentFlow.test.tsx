import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { NotificationSettingsPage } from '@/pages/notificationSettings/NotificationSettingsPage'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NotificationConsentFlow } from '@/features/notificationPreferences/components/NotificationConsentFlow'
import { useFirstNotificationConsent } from '@/features/notificationPreferences/hooks/useFirstNotificationConsent'
import { getNotificationSettings } from '@/features/notificationPreferences/api/getNotificationSettings'
import { updateNotificationSettings } from '@/features/notificationPreferences/api/updateNotificationSettings'
import {
  hasNativeNotifications,
  hasNativeNotificationConsent,
  requestNotificationDevice,
} from '@/shared/notifications/nativeNotifications'
import { dispatchNativeBack } from '@/shared/navigation/nativeNavigation'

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
  hasNativeNotificationConsent: vi.fn(),
  requestNotificationDevice: vi.fn(),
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
  platform: 'ANDROID' as const,
  permission: 'undetermined' as 'undetermined' | 'denied' | 'granted',
  canAskAgain: true,
  configured: true,
  tokenAvailable: false,
  registered: true,
  consentCompleted: false,
}
const Harness = () => {
  const flow = useFirstNotificationConsent()
  return (
    <>
      <p>{flow.blocking ? '알림 안내 우선' : '홈 이용'}</p>
      <NotificationConsentFlow flow={flow} />
    </>
  )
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
      <Harness />
    </QueryClientProvider>,
  )
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(hasNativeNotifications).mockReturnValue(true)
  vi.mocked(hasNativeNotificationConsent).mockReturnValue(true)
  vi.mocked(getNotificationSettings).mockResolvedValue({
    pushEnabled: true,
    marketingConsent: false,
  })
  vi.mocked(updateNotificationSettings).mockImplementation(
    async (_id, body) => body,
  )
  vi.mocked(requestNotificationDevice).mockImplementation(async (action) => ({
    ...device,
    ...(action === 'complete-consent' ? { consentCompleted: true } : {}),
  }))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('괜찮아요는 체크 값을 버리고 권한/API 저장 없이 완료 이력만 기록한다', async () => {
  setup()
  fireEvent.click(await screen.findByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: '괜찮아요' }))
  expect(await screen.findByText('Hashi 알림 수신을 거부했어요.')).toBeVisible()
  expect(updateNotificationSettings).not.toHaveBeenCalled()
  expect(requestNotificationDevice).not.toHaveBeenCalledWith(
    'request-permission',
  )
  expect(requestNotificationDevice).toHaveBeenCalledWith('complete-consent')
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
})

it.each(['granted', 'denied', 'undetermined'] as const)(
  'OS 권한 %s에도 광고 동의를 저장하고 실제 결과만 안내한다',
  async (permission) => {
    vi.mocked(requestNotificationDevice).mockImplementation(async (action) => ({
      ...device,
      permission:
        action === 'request-permission' ? permission : device.permission,
      consentCompleted: action === 'complete-consent',
    }))
    setup()
    fireEvent.click(await screen.findByRole('checkbox'))
    const accept = screen.getByRole('button', { name: '받을게요' })
    await waitFor(() => expect(accept).toBeEnabled())
    fireEvent.click(accept)
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    )
    expect(updateNotificationSettings).toHaveBeenCalledWith(
      device.installationId,
      { pushEnabled: true, marketingConsent: true },
    )
    if (permission === 'undetermined')
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    else
      expect(screen.getByRole('status')).toHaveTextContent(
        permission === 'granted' ? '동의했어요' : '거부했어요',
      )
  },
)

it('동의 저장 중 중복 입력과 뒤로가기를 막고 실패 시 모달에서 다시 선택한다', async () => {
  const pending = createDeferred<{
    pushEnabled: boolean
    marketingConsent: boolean
  }>()
  vi.mocked(updateNotificationSettings).mockReturnValueOnce(pending.promise)
  setup()
  const accept = await screen.findByRole('button', { name: '받을게요' })
  await waitFor(() => expect(accept).toBeEnabled())
  fireEvent.click(accept)
  fireEvent.click(accept)
  await waitFor(() =>
    expect(updateNotificationSettings).toHaveBeenCalledTimes(1),
  )
  expect(accept).toBeDisabled()
  expect(dispatchNativeBack().intercepted).toBe(true)
  expect(screen.getByRole('alertdialog')).toBeVisible()
  pending.reject(new Error('offline'))
  expect(await screen.findByRole('alert')).toHaveTextContent('저장')
  expect(requestNotificationDevice).not.toHaveBeenCalledWith('complete-consent')
  fireEvent.click(accept)
  await waitFor(() =>
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
  )
})

it('이력 저장 실패 시 닫지 않고 재시도할 수 있다', async () => {
  vi.mocked(requestNotificationDevice)
    .mockReset()
    .mockImplementation(async (action) => {
      if (action === 'complete-consent') throw new Error('storage')
      return device
    })
  setup()
  fireEvent.click(await screen.findByRole('button', { name: '괜찮아요' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('저장')
  expect(screen.getByRole('alertdialog')).toBeVisible()
})

it('완료한 설치는 다시 표시하지 않고 일반 브라우저/구버전 앱에서는 요청하지 않는다', async () => {
  vi.mocked(requestNotificationDevice).mockResolvedValue({
    ...device,
    consentCompleted: true,
  })
  const view = setup()
  await waitFor(() => expect(screen.getByText('홈 이용')).toBeVisible())
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  view.unmount()
  vi.mocked(requestNotificationDevice).mockClear()
  vi.mocked(hasNativeNotificationConsent).mockReturnValue(false)
  setup()
  expect(requestNotificationDevice).not.toHaveBeenCalled()
})

it('저장 응답 대기 중 홈을 떠나면 뒤늦게 OS 권한을 요청하지 않는다', async () => {
  const pending = createDeferred<{
    pushEnabled: boolean
    marketingConsent: boolean
  }>()
  vi.mocked(updateNotificationSettings).mockReturnValueOnce(pending.promise)
  const view = setup()
  const accept = await screen.findByRole('button', { name: '받을게요' })
  await waitFor(() => expect(accept).toBeEnabled())
  fireEvent.click(accept)
  await waitFor(() => expect(updateNotificationSettings).toHaveBeenCalledOnce())
  view.unmount()
  pending.resolve({ pushEnabled: true, marketingConsent: false })
  await pending.promise
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(requestNotificationDevice).not.toHaveBeenCalledWith(
    'request-permission',
  )
  expect(requestNotificationDevice).not.toHaveBeenCalledWith('complete-consent')
})

it('설정 변경이 끝나기 전 최초 수락을 막고 변경된 전체 알림 값을 유지한다', async () => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('HASHIApp/1')
  const put = createDeferred<{
    pushEnabled: boolean
    marketingConsent: boolean
  }>()
  vi.mocked(updateNotificationSettings).mockReturnValueOnce(put.promise)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const page = (settings: boolean) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        {settings ? <NotificationSettingsPage /> : <Harness />}
      </MemoryRouter>
    </QueryClientProvider>
  )
  const view = render(page(true))
  fireEvent.click(await screen.findByRole('switch', { name: '전체 알림' }))
  await waitFor(() => expect(updateNotificationSettings).toHaveBeenCalledOnce())
  view.rerender(page(false))
  const accept = await screen.findByRole('button', { name: '받을게요' })
  expect(accept).toBeDisabled()
  put.resolve({ pushEnabled: false, marketingConsent: false })
  await waitFor(() => expect(accept).toBeEnabled())
  fireEvent.click(accept)
  await waitFor(() =>
    expect(updateNotificationSettings).toHaveBeenCalledTimes(2),
  )
  expect(updateNotificationSettings).toHaveBeenLastCalledWith(
    device.installationId,
    { pushEnabled: false, marketingConsent: false },
  )
})

it.each(['request-permission', 'complete-consent'] as const)(
  '%s 실패 뒤 괜찮아요는 저장된 광고 동의를 해제하고 전체 알림은 유지한다',
  async (failedAction) => {
    vi.mocked(getNotificationSettings).mockResolvedValue({
      pushEnabled: false,
      marketingConsent: false,
    })
    let fail = true
    vi.mocked(requestNotificationDevice).mockImplementation(async (action) => {
      if (action === failedAction && fail) {
        fail = false
        throw new Error('bridge failed')
      }
      return { ...device, consentCompleted: action === 'complete-consent' }
    })
    setup()
    fireEvent.click(await screen.findByRole('checkbox'))
    const accept = screen.getByRole('button', { name: '받을게요' })
    await waitFor(() => expect(accept).toBeEnabled())
    fireEvent.click(accept)
    await screen.findByRole('alert')
    expect(updateNotificationSettings).toHaveBeenLastCalledWith(
      device.installationId,
      { pushEnabled: false, marketingConsent: true },
    )
    fireEvent.click(screen.getByRole('button', { name: '괜찮아요' }))
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    )
    expect(updateNotificationSettings).toHaveBeenLastCalledWith(
      device.installationId,
      { pushEnabled: false, marketingConsent: false },
    )
    expect(
      vi
        .mocked(requestNotificationDevice)
        .mock.calls.filter(([action]) => action === 'request-permission'),
    ).toHaveLength(1)
  },
)

it('광고 동의 해제 실패는 완료로 처리하지 않고 괜찮아요로 재시도한다', async () => {
  vi.mocked(requestNotificationDevice).mockImplementation(async (action) => {
    if (action === 'request-permission') throw new Error('bridge failed')
    return { ...device, consentCompleted: action === 'complete-consent' }
  })
  setup()
  fireEvent.click(await screen.findByRole('checkbox'))
  const accept = screen.getByRole('button', { name: '받을게요' })
  await waitFor(() => expect(accept).toBeEnabled())
  fireEvent.click(accept)
  await screen.findByRole('alert')
  vi.mocked(updateNotificationSettings).mockRejectedValueOnce(
    new Error('offline'),
  )
  fireEvent.click(screen.getByRole('button', { name: '괜찮아요' }))
  await waitFor(() =>
    expect(updateNotificationSettings).toHaveBeenCalledTimes(2),
  )
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '괜찮아요' })).toBeEnabled(),
  )
  expect(screen.getByRole('alertdialog')).toBeVisible()
  expect(requestNotificationDevice).not.toHaveBeenCalledWith('complete-consent')
  fireEvent.click(screen.getByRole('button', { name: '괜찮아요' }))
  await waitFor(() =>
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
  )
  expect(updateNotificationSettings).toHaveBeenLastCalledWith(
    device.installationId,
    { pushEnabled: true, marketingConsent: false },
  )
})
