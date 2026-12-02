import { expect, it } from 'vitest'
import { TOAST_CHANNEL } from '@hashi/mobile-webview-protocol/toast'
import { readWebViewToast, updateWebViewToast } from './useWebViewToast'

const origin = 'https://qa.example.com'
const toast = {
  channel: TOAST_CHANNEL,
  type: 'show',
  id: 'first',
  text: '복사 완료',
  icon: 'link',
} as const
const dismiss = {
  channel: TOAST_CHANNEL,
  type: 'dismiss',
  id: toast.id,
} as const

it('only accepts valid toast messages from the WebView origin', () => {
  const event = { url: origin + '/saved', data: JSON.stringify(toast) }
  expect(readWebViewToast(event, origin)).toEqual(toast)
  expect(
    readWebViewToast({ ...event, url: 'https://other.example.com' }, origin),
  ).toBeUndefined()
  expect(
    readWebViewToast(
      { ...event, data: JSON.stringify({ ...toast, icon: 'invalid' }) },
      origin,
    ),
  ).toBeUndefined()
})

it('ignores a dismissal for a toast that has already been replaced', () => {
  const replacement = { ...toast, id: 'second' }
  expect(updateWebViewToast(toast, replacement)).toBe(replacement)
  expect(updateWebViewToast(replacement, dismiss)).toBe(replacement)
  expect(
    updateWebViewToast(replacement, { ...dismiss, id: replacement.id }),
  ).toBeNull()
})
