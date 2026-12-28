import { expect, it, vi } from 'vitest'
import { createNotificationConsentHistory } from './notificationConsentHistory'

it('선택 완료 이력은 재시작·로그아웃 후 유지되고 새 설치에는 적용되지 않는다', async () => {
  let stored: string | null = null
  const deps = {
    read: async () => stored,
    write: async (value: string) => {
      stored = value
    },
  }
  const first = createNotificationConsentHistory(deps)
  expect(await first.isCompleted('install-a')).toBe(false)
  await first.complete('install-a')
  const restarted = createNotificationConsentHistory(deps)
  expect(await restarted.isCompleted('install-a')).toBe(true)
  expect(await restarted.isCompleted('install-b')).toBe(false)
})

it('저장 실패를 완료로 기록하지 않고 재시도를 허용한다', async () => {
  const write = vi
    .fn()
    .mockRejectedValueOnce(new Error('storage'))
    .mockResolvedValue(undefined)
  const history = createNotificationConsentHistory({
    read: async () => null,
    write,
  })
  await expect(history.complete('install-a')).rejects.toThrow('storage')
  expect(await history.isCompleted('install-a')).toBe(false)
  await expect(history.complete('install-a')).resolves.toBeUndefined()
})
