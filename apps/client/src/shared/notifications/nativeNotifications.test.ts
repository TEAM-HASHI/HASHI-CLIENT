import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NOTIFICATION_CHANNEL } from '@hashi/mobile-webview-protocol/notifications'
import { requestNotificationDevice } from '@/shared/notifications/nativeNotifications'

const postMessage = vi.fn()
const state = {
  installationId: '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
  platform: 'IOS',
  permission: 'granted',
  canAskAgain: false,
  configured: true,
  tokenAvailable: true,
  registered: true,
}
const reply = (extra = {}) => {
  const request = JSON.parse(postMessage.mock.calls.at(-1)![0]) as {
    id: string
    documentId: string
  }
  window.dispatchEvent(
    new CustomEvent(NOTIFICATION_CHANNEL, {
      detail: { ...request, status: 'success', state, ...extra },
    }),
  )
}
beforeEach(() => {
  postMessage.mockClear()
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
    'HASHIApp/1 HASHINotifications/1',
  )
  vi.stubGlobal('ReactNativeWebView', { postMessage })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('does not send native requests from an ordinary browser', async () => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('browser')
  await expect(requestNotificationDevice()).rejects.toThrow('unavailable')
  expect(postMessage).not.toHaveBeenCalled()
})

it('validates the matching document and returns device metadata without tokens', async () => {
  const result = requestNotificationDevice()
  reply({
    state: { ...state, pushToken: 'private-fcm', accessToken: 'private-auth' },
  })
  expect(await result).toEqual(state)
  expect(JSON.stringify(await result)).not.toContain('private')
})

it('ignores other documents and shares an in-flight permission request', async () => {
  const result = requestNotificationDevice('request-permission')
  expect(requestNotificationDevice('request-permission')).toBe(result)
  reply({ documentId: 'other-document' })
  expect(postMessage).toHaveBeenCalledOnce()
  reply()
  await expect(result).resolves.toEqual(state)
})

it('rejects malformed state instead of displaying a successful permission', async () => {
  const result = requestNotificationDevice()
  reply({ state: { ...state, permission: 'anything' } })
  await expect(result).rejects.toThrow('Invalid')
})

it('times out and allows a new request', async () => {
  vi.useFakeTimers()
  const result = requestNotificationDevice()
  const rejection = expect(result).rejects.toThrow('timed out')
  await vi.advanceTimersByTimeAsync(30_000)
  await rejection
  const retry = requestNotificationDevice()
  reply()
  await expect(retry).resolves.toEqual(state)
})

it('releases pending handlers when the document leaves', async () => {
  const result = requestNotificationDevice()
  const rejection = expect(result).rejects.toThrow('unloaded')
  window.dispatchEvent(new Event('pagehide'))
  await rejection
  const retry = requestNotificationDevice()
  reply()
  await expect(retry).resolves.toEqual(state)
})

it('선택 완료 이력을 검증해 전달하고 완료 액션을 보낸다', async () => {
  const result = requestNotificationDevice('complete-consent')
  reply({ state: { ...state, consentCompleted: true } })
  await expect(result).resolves.toEqual({ ...state, consentCompleted: true })
  expect(JSON.parse(postMessage.mock.calls.at(-1)![0]).action).toBe(
    'complete-consent',
  )
})
