import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { NativePushListener } from '@/features/notification/components/NativePushListener'
import { connectNativePush } from '@/shared/notifications/nativePush'
import { notificationQueryKeys } from '@/features/notification/queries/notificationQueryKeys'
import { noticeQueryKeys } from '@/features/notice/noticeQueryKeys'
import {
  clearAuthSession,
  startAuthenticatedSession,
  getAuthSessionVersion,
} from '@/shared/auth/authSession'
import type { NativePushEvent } from '@hashi/mobile-webview-protocol/push'
vi.mock('@/shared/notifications/nativePush', () => ({
  connectNativePush: vi.fn(),
}))
let receive: (event: NativePushEvent) => void
const base = {
  channel: 'hashi:push:v1' as const,
  documentId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
}
const opened: NativePushEvent = {
  ...base,
  kind: 'opened',
  deliveryId: 'fcm:1',
  target: { notificationId: 1, type: 'POINT_REWARDED', targetId: null },
}
const Probe = () => {
  const location = useLocation()
  return (
    <p data-testid="location">
      {location.pathname}
      {location.search}:{JSON.stringify(location.state)}:{location.key}
    </p>
  )
}
const setup = () => {
  const client = new QueryClient()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
        <NativePushListener />
        <Probe />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}
beforeEach(() => {
  vi.resetAllMocks()
  clearAuthSession()
  vi.mocked(connectNativePush).mockImplementation((callback) => {
    receive = callback
    return vi.fn()
  })
})
afterEach(cleanup)
it('수신만으로 읽음 처리나 이동 없이 현재 세션 목록/빨간 점을 갱신한다', async () => {
  startAuthenticatedSession('token')
  const client = setup()
  const version = getAuthSessionVersion()
  client.setQueryData(notificationQueryKeys.list(version), { pages: [] })
  client.setQueryData(notificationQueryKeys.unread(version), {
    hasUnread: false,
  })
  receive({ ...base, kind: 'received' })
  await waitFor(() =>
    expect(
      client.getQueryState(notificationQueryKeys.unread(version))
        ?.isInvalidated,
    ).toBe(true),
  )
  expect(
    client.getQueryState(notificationQueryKeys.list(version))?.isInvalidated,
  ).toBe(true)
  expect(screen.getByTestId('location')).toHaveTextContent('/:null')
})
it('비회원 클릭은 상세 정보 없이 이동하고 인증 후에만 선택 메타데이터를 전달한다', async () => {
  setup()

  await act(async () => receive(opened))
  expect(screen.getByTestId('location')).toHaveTextContent(
    '/notifications:null:',
  )

  await act(async () => startAuthenticatedSession('new-user'))
  expect(screen.getByTestId('location')).toHaveTextContent(
    '/notifications:null:',
  )

  await act(async () => receive(opened))
  const expectedState = {
    nativePush: opened,
    nativePushSessionVersion: getAuthSessionVersion(),
  }
  expect(screen.getByTestId('location')).toHaveTextContent(
    `/notifications:${JSON.stringify(expectedState)}:`,
  )
})
it('같은 세션의 중복 전달은 새 history entry를 만들지 않는다', async () => {
  startAuthenticatedSession('token')
  setup()
  await act(async () => receive(opened))
  expect(screen.getByTestId('location')).toHaveTextContent('nativePush')

  const current = screen.getByTestId('location').textContent
  await act(async () => receive(opened))
  expect(screen.getByTestId('location').textContent).toBe(current)
})

it.each([false, true])(
  '공지 클릭은 회원 여부 %s와 무관하게 공개 상세에 연결한다',
  async (member) => {
    if (member) startAuthenticatedSession('member')
    setup()
    receive({
      ...base,
      kind: 'opened',
      deliveryId: 'notice-42',
      target: { type: 'SERVICE_NOTICE', targetId: 42 },
    })
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/notifications?tab=notice&notice=42:',
      ),
    )
    expect(screen.getByTestId('location')).toHaveTextContent('nativePush')
  },
)

it.each([false, true])(
  '공지 수신은 회원 여부 %s의 공지 캐시만 갱신한다',
  async (member) => {
    if (member) startAuthenticatedSession('member')
    const client = setup()
    const version = getAuthSessionVersion()
    const noticeKey = noticeQueryKeys.infiniteList(version)
    const newsKey = notificationQueryKeys.list(version)
    client.setQueryData(noticeKey, { pages: [] })
    client.setQueryData(newsKey, { pages: [] })
    receive({ ...base, kind: 'received', scope: 'notice' })
    await waitFor(() =>
      expect(client.getQueryState(noticeKey)?.isInvalidated).toBe(true),
    )
    expect(client.getQueryState(newsKey)?.isInvalidated).toBe(false)
    expect(screen.getByTestId('location')).toHaveTextContent('/:null')
  },
)
