import { act, cleanup, render, screen } from '@testing-library/react'
import { LinkIcon } from '@hashi/hds-icons'
import { DEFAULT_TOAST_TIMEOUT, showToast, toastQueue } from '@hashi/hds-ui'
import {
  TOAST_CHANNEL,
  TOAST_USER_AGENT,
} from '@hashi/mobile-webview-protocol/toast'
import { afterEach, expect, it, vi } from 'vitest'
import { AppToastRegion } from '@/app/layout/AppToastRegion'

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
