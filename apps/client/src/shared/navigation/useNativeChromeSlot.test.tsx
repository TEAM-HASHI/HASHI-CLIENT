import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { createToastQueue, ToastRegion } from '@hashi/hds-ui'
import {
  CHROME_CHANNEL,
  CHROME_USER_AGENT,
} from '@hashi/mobile-webview-protocol/chrome'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { useNativeChromeSlot } from '@/shared/navigation/useNativeChromeSlot'

const model = { kind: 'home' } as const
const Header = () => {
  const { ref, replaced } = useNativeChromeSlot<HTMLElement>(model)
  return (
    <header ref={ref} hidden={replaced}>
      저장 컬렉션
    </header>
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('yields the native header to the web header while a toast is visible', async () => {
  const queue = createToastQueue()
  const postMessage = vi.fn()
  vi.stubGlobal('ReactNativeWebView', { postMessage })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 32, 393, 50),
  )
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
    `HASHINavigation/1 ${CHROME_USER_AGENT}`,
  )
  render(
    <MemoryRouter>
      <Header />
      <ToastRegion queue={queue} />
    </MemoryRouter>,
  )
  const latest = () => JSON.parse(postMessage.mock.lastCall![0])
  const accept = () =>
    act(() =>
      window.dispatchEvent(
        new CustomEvent(CHROME_CHANNEL, {
          detail: { ...latest(), type: 'accepted' },
        }),
      ),
    )
  await waitFor(() => expect(postMessage).toHaveBeenCalled())
  accept()
  expect(screen.queryByRole('banner')).not.toBeInTheDocument()

  act(() => {
    queue.add({ children: '컬렉션 링크가 복사되었어요.' })
  })
  expect(screen.getByText('컬렉션 링크가 복사되었어요.')).toBeVisible()
  await waitFor(() => expect(latest().frame).toBeNull())
  expect(screen.getByRole('banner')).toBeVisible()

  act(() => queue.clear())
  await waitFor(() => expect(latest().frame).not.toBeNull())
  expect(screen.getByRole('banner')).toBeVisible()
  accept()
  expect(screen.queryByRole('banner')).not.toBeInTheDocument()
})
