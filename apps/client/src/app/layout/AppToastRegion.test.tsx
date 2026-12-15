import { act, cleanup, render, screen } from '@testing-library/react'
import {
  CopyIcon,
  LinkIcon,
  SearchIcon,
  WarningTriangleLightIcon,
} from '@hashi/hds-icons'
import { DEFAULT_TOAST_TIMEOUT, showToast, toastQueue } from '@hashi/hds-ui'
import {
  TOAST_ARTWORK_USER_AGENT,
  TOAST_CHANNEL,
  TOAST_DARK_WARNING_USER_AGENT,
  TOAST_USER_AGENT,
} from '@hashi/mobile-webview-protocol/toast'
import { afterEach, expect, it, vi } from 'vitest'
import { AppToastRegion } from '@/app/layout/AppToastRegion'
import { WarningToastBridgeIcon } from '@/shared/components/WarningToastBridgeIcon'

afterEach(() => {
  cleanup()
  toastQueue.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it.each(['Mozilla/5.0', 'HASHINavigation/1 HASHIChrome/1'])(
  'keeps the web toast without native toast support (%s)',
  (userAgent) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
    const postMessage = vi.fn()
    vi.stubGlobal('ReactNativeWebView', { postMessage })
    render(<AppToastRegion />)
    act(() => {
      showToast({ children: '복사 완료' })
    })
    expect(screen.getByText('복사 완료')).toBeVisible()
    expect(postMessage).not.toHaveBeenCalled()
  },
)

it('sends the toast and its expiry to the app without displaying it in the WebView', () => {
  vi.useFakeTimers()
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    `HASHINavigation/1 ${TOAST_USER_AGENT}`,
  )
  const postMessage = vi.fn()
  vi.stubGlobal('ReactNativeWebView', { postMessage })
  render(<AppToastRegion />)
  let id: string | undefined
  act(() => {
    id = showToast({ children: '복사 완료', icon: <LinkIcon /> })
  })
  expect(screen.queryByText('복사 완료')).not.toBeInTheDocument()
  const messages = () =>
    postMessage.mock.calls.map(([data]) => JSON.parse(data))
  expect(messages()).toEqual([
    {
      channel: TOAST_CHANNEL,
      type: 'show',
      id,
      text: '복사 완료',
      icon: 'link',
    },
  ])
  act(() => {
    vi.advanceTimersByTime(DEFAULT_TOAST_TIMEOUT)
  })
  expect(messages().at(-1)).toEqual({
    channel: TOAST_CHANNEL,
    type: 'dismiss',
    id,
  })
})

it.each([
  ['unknown component', <SearchIcon />, TOAST_ARTWORK_USER_AGENT],
  ['unknown image', <img src="/other.svg" alt="" />, TOAST_ARTWORK_USER_AGENT],
  [
    'warning on an older app',
    <WarningToastBridgeIcon bridgeId="map-toast-warning" />,
    '',
  ],
  [
    'web-only warning',
    <WarningTriangleLightIcon className="size-5" />,
    TOAST_ARTWORK_USER_AGENT,
  ],
  ['copy on an older app', <CopyIcon />, ''],
  [
    'reservation warning on an app without dark artwork support',
    <WarningToastBridgeIcon bridgeId="warning-triangle-dark" />,
    TOAST_ARTWORK_USER_AGENT,
  ],
])('keeps the web toast for %s', (_, icon, capability) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    `HASHINavigation/1 ${TOAST_USER_AGENT} ${capability}`,
  )
  const postMessage = vi.fn()
  vi.stubGlobal('ReactNativeWebView', { postMessage })
  render(<AppToastRegion />)
  act(() => {
    showToast({ children: '토스트 메시지', icon })
  })
  expect(screen.getByText('토스트 메시지')).toBeVisible()
  expect(postMessage).not.toHaveBeenCalled()
})

it.each([
  [undefined, undefined],
  [<CopyIcon />, 'copy'],
  [
    <WarningToastBridgeIcon bridgeId="map-toast-warning" />,
    'map-toast-warning',
  ],
  [
    <WarningToastBridgeIcon bridgeId="search-toast-warning" />,
    'search-toast-warning',
  ],
  [
    <WarningToastBridgeIcon bridgeId="warning-triangle-dark" />,
    'warning-triangle-dark',
  ],
])(
  'relays supported artwork or iconless text to current apps (%#)',
  (icon, id) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      `HASHINavigation/1 ${TOAST_USER_AGENT} ${TOAST_ARTWORK_USER_AGENT} ${TOAST_DARK_WARNING_USER_AGENT}`,
    )
    const postMessage = vi.fn()
    vi.stubGlobal('ReactNativeWebView', { postMessage })
    render(<AppToastRegion />)
    act(() => {
      showToast({ children: '토스트 메시지', icon })
    })
    expect(screen.queryByText('토스트 메시지')).not.toBeInTheDocument()
    expect(JSON.parse(postMessage.mock.calls[0][0])).toMatchObject({
      type: 'show',
      text: '토스트 메시지',
    })
    expect(JSON.parse(postMessage.mock.calls[0][0]).icon).toBe(id)
  },
)

it.each([
  ['map-toast-warning', '#F6F6F6'],
  ['warning-triangle-dark', '#273033'],
] as const)(
  'keeps the warning artwork in the web toast (%s)',
  (bridgeId, outline) => {
    render(<AppToastRegion />)
    act(() => {
      showToast({
        children: '토스트 메시지',
        icon: <WarningToastBridgeIcon bridgeId={bridgeId} />,
      })
    })
    const icon = screen.getByRole('alert').querySelector('svg')
    expect(icon).toHaveAttribute('width', '26')
    expect(icon).toHaveAttribute('height', '26')
    expect(
      Array.from(icon?.querySelectorAll('path') ?? [], (path) =>
        path.getAttribute('fill'),
      ),
    ).toEqual(['#FF5D5D', outline])
  },
)
