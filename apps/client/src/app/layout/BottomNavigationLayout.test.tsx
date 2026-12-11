import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { useState } from 'react'
import {
  ATOMIC_TABS_USER_AGENT,
  CHROME_CHANNEL,
  CHROME_USER_AGENT,
} from '@hashi/mobile-webview-protocol/chrome'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { BottomNavigationLayout } from '@/app/layout/BottomNavigationLayout'
import { PageFixedAreaProvider } from '@/shared/components/pageFixedArea/PageFixedArea'
const auth = vi.hoisted(() => ({ isAuthenticated: false }))
vi.mock('@/shared/hooks/useAuthStatus', () => ({ useAuthStatus: () => auth }))
beforeEach(() => {
  auth.isAuthenticated = false
})

const State = () => {
  const location = useLocation()
  return <output>{JSON.stringify(location.state)}</output>
}
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
it('only emits a reset when reselecting the active map tab', () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<BottomNavigationLayout />}>
          <Route path="*" element={<State />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('button', { name: '지도' }))
  expect(screen.getByRole('status')).toHaveTextContent('null')
  fireEvent.click(screen.getByRole('button', { name: '지도' }))
  expect(screen.getByRole('status')).toHaveTextContent('resetMap')
})

it.each([
  ['Android', CHROME_USER_AGENT],
  ['iOS', `${CHROME_USER_AGENT} ${ATOMIC_TABS_USER_AGENT}`],
] as const)(
  'uses the portaled tab position in the native offer on %s',
  async (_, capabilities) => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      `HASHINavigation/1 ${capabilities}`,
    )
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (!this.isConnected) return new DOMRect()
        return new DOMRect(
          0,
          this.closest('[data-page-fixed-root]') ? 700 : 0,
          393,
          73,
        )
      },
    )
    const postMessage = vi.fn()
    vi.stubGlobal('ReactNativeWebView', { postMessage })
    const Layout = () => {
      const [container, setContainer] = useState<HTMLDivElement | null>(null)
      return (
        <PageFixedAreaProvider container={container}>
          <BottomNavigationLayout />
          <div ref={setContainer} data-page-fixed-root />
        </PageFixedAreaProvider>
      )
    }
    render(
      <MemoryRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="*" element={<State />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(postMessage).toHaveBeenCalled()
      expect(JSON.parse(postMessage.mock.lastCall![0])).toMatchObject({
        frame: { y: 700, height: 73 },
      })
    })
  },
)

it.each([
  ['Android', CHROME_USER_AGENT, false],
  ['iOS', `${CHROME_USER_AGENT} ${ATOMIC_TABS_USER_AGENT}`, true],
] as const)(
  'keeps web tabs after a modal closes until %s accepts the new offer',
  async (_, capabilities, atomic) => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      `HASHINavigation/1 ${capabilities}`,
    )
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 700, 393, 73),
    )
    const postMessage = vi.fn()
    vi.stubGlobal('ReactNativeWebView', { postMessage })
    render(
      <MemoryRouter initialEntries={['/map']}>
        <Routes>
          <Route element={<BottomNavigationLayout />}>
            <Route path="*" element={<State />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    if (!atomic) expect(screen.getByRole('navigation')).toBeVisible()
    await waitFor(() => expect(postMessage).toHaveBeenCalled())
    const latestOffer = () => JSON.parse(postMessage.mock.lastCall![0])
    const offer = latestOffer()
    expect(offer).toMatchObject({ model: { kind: 'tabs', selected: 'map' } })
    const send = (detail: object) =>
      act(() => {
        window.dispatchEvent(
          new CustomEvent(CHROME_CHANNEL, {
            detail: { ...latestOffer(), ...detail },
          }),
        )
      })
    send({ type: 'accepted', key: 'old-route' })
    if (!atomic) expect(screen.getByRole('navigation')).toBeVisible()
    send({ type: 'accepted' })
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()

    const modal = document.createElement('div')
    modal.setAttribute('aria-modal', 'true')
    document.body.append(modal)
    try {
      await waitFor(() => expect(latestOffer().frame).toBeNull())
      expect(screen.getByRole('navigation')).toBeVisible()
      send({ type: 'action', action: 'map', id: offer.id })
      expect(screen.getByRole('status')).toHaveTextContent('null')
    } finally {
      modal.remove()
    }

    await waitFor(() => expect(latestOffer().frame).not.toBeNull())
    expect(screen.getByRole('navigation')).toBeVisible()
    send({ type: 'accepted', id: offer.id })
    expect(screen.getByRole('navigation')).toBeVisible()
    send({ type: 'accepted' })
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    send({ type: 'action', action: 'map' })
    expect(screen.getByRole('status')).toHaveTextContent('resetMap')
  },
)

it.each([
  ['/notifications', false, true],
  ['/notifications', true, false],
  ['/notifications?tab=notice', false, false],
  ['/notifications/?tab=notice', false, false],
  ['/notifications?tab=notice&notice=1', false, false],
  ['/notifications?previewUser=member', false, false],
  ['/notifications?previewNews=guest', true, true],
  ['/', false, true],
] as const)(
  'bottom menu on %s (authenticated: %s) is visible: %s',
  (entry, authenticated, visible) => {
    auth.isAuthenticated = authenticated
    render(
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route element={<BottomNavigationLayout />}>
            <Route path="*" element={<State />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    const navigation = screen.queryByRole('navigation', {
      name: '하단 내비게이션',
    })
    if (visible) {
      expect(navigation).toBeVisible()
      if (entry.startsWith('/notifications'))
        expect(screen.getByRole('button', { name: '홈' })).toHaveAttribute(
          'aria-current',
          'page',
        )
    } else expect(navigation).not.toBeInTheDocument()
  },
)
