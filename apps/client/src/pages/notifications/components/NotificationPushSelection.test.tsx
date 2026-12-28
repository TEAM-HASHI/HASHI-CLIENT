import { StrictMode } from 'react'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NotificationPushSelection } from '@/pages/notifications/components/NotificationPushSelection'
import type { NativePushEvent } from '@hashi/mobile-webview-protocol/push'
const intent = {
  channel: 'hashi:push:v1',
  documentId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
  kind: 'opened',
  deliveryId: 'm1',
  target: { notificationId: 12, type: 'PAYMENT_REQUESTED', targetId: 34 },
} satisfies Extract<NativePushEvent, { kind: 'opened' }>
afterEach(cleanup)
it('최소 메타데이터를 기존 선택 모델로 변환하고 해석된 목적지만 사용한다', async () => {
  const onResolved = vi.fn()
  const onSelect = vi
    .fn()
    .mockResolvedValue({ kind: 'reservationDetail', reservationId: '34' })
  render(
    <StrictMode>
      <NotificationPushSelection
        intent={intent}
        onSelect={onSelect}
        onResolved={onResolved}
        onDismiss={vi.fn()}
      />
    </StrictMode>,
  )
  await waitFor(() =>
    expect(onResolved).toHaveBeenCalledWith({
      kind: 'reservationDetail',
      reservationId: '34',
    }),
  )
  expect(onSelect).toHaveBeenCalledTimes(1)
  expect(onSelect).toHaveBeenCalledWith({
    id: '12',
    kind: 'paymentRequested',
    targetId: 34,
    isRead: false,
  })
})
it('선택 실패는 성공으로 닫지 않고 명시적으로 재시도한다', async () => {
  const onResolved = vi.fn()
  const onSelect = vi
    .fn()
    .mockResolvedValueOnce(undefined)
    .mockResolvedValue({ kind: 'mypage' })
  render(
    <NotificationPushSelection
      intent={intent}
      onSelect={onSelect}
      onResolved={onResolved}
      onDismiss={vi.fn()}
    />,
  )
  fireEvent.click(await screen.findByRole('button', { name: '다시 시도하기' }))
  await waitFor(() =>
    expect(onResolved).toHaveBeenCalledWith({ kind: 'mypage' }),
  )
  expect(onSelect).toHaveBeenCalledTimes(2)
})
it('화면을 떠나면 늦은 성공이 이동이나 ACK를 실행하지 않는다', async () => {
  let complete!: (value: { kind: 'mypage' }) => void
  const pending = new Promise<{ kind: 'mypage' }>((resolve) => {
    complete = resolve
  })
  const onResolved = vi.fn()
  const view = render(
    <NotificationPushSelection
      intent={intent}
      onSelect={() => pending}
      onResolved={onResolved}
      onDismiss={vi.fn()}
    />,
  )
  view.unmount()
  complete({ kind: 'mypage' })
  await pending
  expect(onResolved).not.toHaveBeenCalled()
})
