import { beforeEach, expect, it, vi } from 'vitest'
const storage = vi.hoisted(() => new Map<string, string>())
vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'device',
  getItemAsync: vi.fn(async (key: string) => storage.get(key) ?? null),
  setItemAsync: vi.fn(async (key: string, value: string) => {
    storage.set(key, value)
  }),
  deleteItemAsync: vi.fn(async (key: string) => {
    storage.delete(key)
  }),
}))
import {
  APP_LOGOUT_INTENT_KEY,
  APP_REFRESH_KEY,
  readPendingAppLogout,
} from './pendingAppLogout'
beforeEach(() => storage.clear())
it('does not mistake a completed legacy logout for pending device cleanup', async () => {
  storage.set(APP_LOGOUT_INTENT_KEY, '1')
  expect(await readPendingAppLogout()).toBeNull()
})
it('preserves a legacy logout with remaining refresh proof', async () => {
  storage.set(APP_LOGOUT_INTENT_KEY, '1')
  storage.set(APP_REFRESH_KEY, 'old-refresh')
  expect(await readPendingAppLogout()).toEqual({ refreshToken: 'old-refresh' })
})
it('blocks a new pending logout even when its refresh proof is missing', async () => {
  storage.set(APP_LOGOUT_INTENT_KEY, 'pending')
  expect(await readPendingAppLogout()).toEqual({ refreshToken: null })
})
