import { expect, it, vi } from 'vitest'
import {
  CopyIcon,
  LinkIcon,
  MyReservationIcon,
  WarningTriangleDarkIcon,
  WarningTriangleLegacyIcon,
  WarningTriangleLightIcon,
} from '@hashi/hds-icons/native'
import { TOAST_CHANNEL } from '@hashi/mobile-webview-protocol/toast'
import { readWebViewToast, updateWebViewToast } from './useWebViewToast'

vi.mock('react-native-svg', () => ({ SvgXml: () => null }))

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

it('keeps copy tintable and accepts both legacy and current warning bridge IDs', () => {
  const copy = CopyIcon({ color: '#fff' })
  expect(copy.props.color).toBe('#fff')
  expect(copy.props.xml).toContain('fill="currentColor"')
  expect(LinkIcon({ color: '#123456' }).props.xml).toContain(
    'stroke="currentColor"',
  )
  for (const icon of [
    'map-toast-warning',
    'search-toast-warning',
    'note',
    'warning-triangle-dark',
  ] as const) {
    const message = { ...toast, icon }
    expect(
      readWebViewToast({ url: origin, data: JSON.stringify(message) }, origin),
    ).toEqual(message)
  }
  const warning = WarningTriangleLightIcon({})
  expect(warning.props.color).toBeUndefined()
  expect(warning.props.xml).toContain('fill="#F6F6F6"')
  expect(warning.props.xml).toContain('fill="#FF5D5D"')
  const darkWarning = WarningTriangleDarkIcon({})
  expect(darkWarning.props.width).toBe(26)
  expect(darkWarning.props.height).toBe(26)
  expect(darkWarning.props.xml).toContain('fill="#273033"')
  expect(darkWarning.props.xml).toContain('fill="#FF5D5D"')
  expect(WarningTriangleLegacyIcon({}).props.xml).toContain(
    'viewBox="0 0 24 24"',
  )
})

it('changes the reservation tab state without tinting the white separator', () => {
  const active = MyReservationIcon({ selected: true })
  const inactive = MyReservationIcon({ selected: false })
  expect(active.props.color).not.toBe(inactive.props.color)
  expect(active.props.xml).toBe(inactive.props.xml)
  expect(active.props.xml).toContain('fill="white"')
})
