import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import { BottomNavigationLayout } from '@/app/layout/BottomNavigationLayout'
import { useNativeNavigation } from '@/app/layout/useNativeNavigation'
import * as backPreview from '@/app/router/installBackPreview'
import { ROUTES } from '@/app/router/path'
import {
  NATIVE_BACK_OVERLAY_EVENT,
  NATIVE_NAVIGATION_CHANNEL,
  useNativeBack,
} from '@/shared/navigation/nativeNavigation'

const Pathname = () => <output>{useLocation().pathname}</output>

const Layout = () => {
  useNativeNavigation()
  return <BottomNavigationLayout />
}

const OverlayPage = () => {
  const [open, setOpen] = useState(false)
  useNativeBack(() => setOpen(false), open, 'overlay')
  return (
    <button onClick={() => setOpen(true)}>
      {open ? 'Overlay open' : 'Open overlay'}
    </button>
  )
}

const renderNavigation = (
  entries: string[],
  isApp = true,
  preview?: { id: string },
  stateful = false,
  Page = Pathname,
  nativeTabs = false,
) => {
  if (preview)
    vi.spyOn(backPreview, 'getBackPreviewId').mockReturnValue(preview.id)
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
    isApp
      ? `HASHIApp/1 HASHINavigation/1${stateful ? ' HASHINavigation/2' : ''}${preview ? ' HASHIBackPreview/1' : ''}${nativeTabs ? ' HASHIChrome/1 HASHITabs/1' : ''}`
      : 'Browser',
  )
  window.history.replaceState({}, '', entries.at(-1)!)
  vi.spyOn(window.history, 'state', 'get').mockReturnValue({
    idx: entries.length - 1,
  })
  const postMessage = vi.fn()
  vi.stubGlobal('ReactNativeWebView', { postMessage })
  render(
    <MemoryRouter
      initialEntries={entries.map((entry, index) =>
        preview && index === entries.length - 1
          ? {
              pathname: entry,
              key: 'detail',
            }
          : entry,
      )}
    >
      <Routes>
        <Route element={<Layout />}>
          <Route path="*" element={<Page />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  return postMessage
}

const requestBack = (expiresAt = Date.now() + 1_000) =>
  fireEvent(
    window,
    new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
      detail: { type: 'back', id: 1, expiresAt },
    }),
  )

it('reports iOS tabs with the destination route without exposing the web fallback', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 700, 393, 73),
  )
  const postMessage = renderNavigation(
    ['/map', ROUTES.home],
    true,
    undefined,
    true,
    Pathname,
    true,
  )
  requestBack()

  const routeMessages = postMessage.mock.calls
    .map(([data]) => JSON.parse(data))
    .filter((message) => message.type === 'navigation-state')
  expect(routeMessages.map(({ tabs }) => tabs?.model.selected)).toEqual([
    'home',
    'map',
  ])
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
  window.history.replaceState({}, '', '/')
})

it.each([ROUTES.home, ROUTES.search])(
  'returns from restaurant detail to the actual entry %s',
  (entry) => {
    const postMessage = renderNavigation([entry, '/restaurants/1'])

    expect(postMessage).not.toHaveBeenCalled()
    requestBack()
    expect(JSON.parse(postMessage.mock.lastCall?.[0])).toEqual({
      channel: NATIVE_NAVIGATION_CHANNEL,
      id: 1,
      status: 'handled',
    })

    expect(screen.getByRole('status').textContent).toBe(entry)
    if (entry === ROUTES.home)
      expect(screen.getByRole('navigation')).toBeInTheDocument()
  },
)

it.each([ROUTES.reservationRequest, ROUTES.collectionNew])(
  'does not bypass a protected route before its handler mounts at %s',
  (route) => {
    const postMessage = renderNavigation([ROUTES.home, route])
    requestBack()

    expect(screen.getByRole('status')).toHaveTextContent(route)
    expect(JSON.parse(postMessage.mock.lastCall?.[0]).status).toBe('handled')
  },
)

it('does not install the native bridge in an ordinary browser', () => {
  const postMessage = renderNavigation([ROUTES.home, '/restaurants/1'], false)
  requestBack()

  expect(postMessage).not.toHaveBeenCalled()
  expect(screen.getByRole('status')).toHaveTextContent('/restaurants/1')
})

it('confirms Android can exit only in response to a fresh request at the root', () => {
  const postMessage = renderNavigation([ROUTES.home])
  expect(postMessage).not.toHaveBeenCalled()
  requestBack()

  expect(JSON.parse(postMessage.mock.lastCall?.[0])).toEqual({
    channel: NATIVE_NAVIGATION_CHANNEL,
    id: 1,
    status: 'root',
  })
})

it('ignores expired requests and requests received before the router catches up', () => {
  const postMessage = renderNavigation([ROUTES.home, '/restaurants/1'])
  requestBack(Date.now() - 1)
  window.history.replaceState({}, '', ROUTES.search)
  requestBack()

  expect(postMessage).not.toHaveBeenCalled()
  expect(screen.getByRole('status').textContent).toBe('/restaurants/1')
})

it('rejects a swipe preview committed for a different history entry', () => {
  const postMessage = renderNavigation([ROUTES.search, '/magazines/1'], true, {
    id: 'capture-1',
  })
  expect(JSON.parse(postMessage.mock.lastCall?.[0])).toMatchObject({
    type: 'preview-route',
    key: 'detail',
    previewId: 'capture-1',
  })

  fireEvent(
    window,
    new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
      detail: {
        type: 'back',
        id: 2,
        expiresAt: Date.now() + 1_000,
        previewKey: 'old-detail',
      },
    }),
  )

  expect(screen.getByRole('status')).toHaveTextContent('/magazines/1')
  fireEvent(
    window,
    new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
      detail: {
        type: 'back',
        id: 3,
        expiresAt: Date.now() + 1_000,
        previewKey: 'detail',
      },
    }),
  )
  expect(screen.getByRole('status')).toHaveTextContent(ROUTES.search)
})

it('does not offer an animation on a protected route even with preview state', () => {
  const postMessage = renderNavigation(
    [ROUTES.search, ROUTES.collectionNew],
    true,
    {
      id: 'capture-1',
    },
  )
  expect(JSON.parse(postMessage.mock.lastCall?.[0])).toMatchObject({
    type: 'preview-route',
    key: 'detail',
    previewId: null,
  })
})

it('keeps the direct-entry fallback when there is no previous screen', () => {
  const postMessage = renderNavigation(['/magazines/1'], true, { id: 'unused' })
  expect(JSON.parse(postMessage.mock.lastCall?.[0]).previewId).toBeNull()

  requestBack()

  expect(screen.getByRole('status')).toHaveTextContent(ROUTES.home)
})

it('waits for route loading to finish before reporting the painted screen and fixed bar', () => {
  vi.useFakeTimers()
  const loading = document.createElement('span')
  loading.hidden = true
  loading.dataset.backPreviewLoading = ''
  document.body.append(loading)
  const bar = document.createElement('nav')
  bar.dataset.backPreviewBar = ''
  vi.spyOn(bar, 'getBoundingClientRect').mockReturnValue({
    top: window.innerHeight * 0.9,
    height: window.innerHeight * 0.1,
  } as DOMRect)
  document.body.append(bar)

  try {
    const postMessage = renderNavigation(['/magazines/1'], true, {
      id: 'unused',
    })
    vi.advanceTimersByTime(160)
    expect(postMessage).toHaveBeenCalledOnce()

    loading.remove()
    vi.advanceTimersByTime(64)
    expect(JSON.parse(postMessage.mock.lastCall?.[0])).toMatchObject({
      type: 'preview-painted',
      key: 'detail',
      barTop: 0.9,
    })
  } finally {
    loading.remove()
    bar.remove()
  }
})

it('correlates navigation to the committed destination, not the first acknowledgement', () => {
  const postMessage = renderNavigation(
    ['/magazines', '/magazines/1'],
    true,
    undefined,
    true,
  )
  const source = JSON.parse(postMessage.mock.lastCall?.[0])
  expect(source).toMatchObject({ type: 'navigation-state' })
  fireEvent(
    window,
    new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
      detail: {
        type: 'back',
        id: 42,
        expiresAt: Date.now() + 1_000,
        documentId: source.documentId,
        sourceKey: source.key,
      },
    }),
  )
  const messages = postMessage.mock.calls.map(([message]) =>
    JSON.parse(message),
  )
  expect(messages).toContainEqual(
    expect.objectContaining({ id: 42, navigating: true }),
  )
  expect(messages.at(-1)).toMatchObject({
    type: 'navigation-state',
    backId: 42,
    documentId: source.documentId,
  })
  expect(messages.at(-1)?.key).not.toBe(source.key)
  expect(screen.getByRole('status')).toHaveTextContent('/magazines')
})

it('lets an open overlay consume back before leaving the page', () => {
  const postMessage = renderNavigation([ROUTES.home, '/restaurants/1'])
  const close = vi.fn((event: Event) => event.preventDefault())
  window.addEventListener(NATIVE_BACK_OVERLAY_EVENT, close, { once: true })

  requestBack()

  expect(close).toHaveBeenCalledOnce()
  expect(screen.getByRole('status')).toHaveTextContent('/restaurants/1')
  expect(JSON.parse(postMessage.mock.lastCall?.[0]).status).toBe('handled')
})

it('withdraws a same-route preview while an overlay is open and restores it after back closes it', async () => {
  const postMessage = renderNavigation(
    [ROUTES.home, '/restaurants/1'],
    true,
    { id: 'capture-1' },
    true,
    OverlayPage,
  )
  const routeMessages = () =>
    postMessage.mock.calls
      .map(([message]) => JSON.parse(message))
      .filter(({ type }) => type === 'preview-route')
  expect(routeMessages().at(-1)?.previewId).toBe('capture-1')
  fireEvent.click(screen.getByRole('button', { name: 'Open overlay' }))
  await waitFor(() => expect(routeMessages().at(-1)?.previewId).toBeNull())
  fireEvent(
    window,
    new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
      detail: {
        type: 'back',
        id: 3,
        expiresAt: Date.now() + 1_000,
        previewKey: 'detail',
      },
    }),
  )
  expect(
    screen.getByRole('button', { name: 'Open overlay' }),
  ).toBeInTheDocument()
  await waitFor(() =>
    expect(routeMessages().at(-1)?.previewId).toBe('capture-1'),
  )
})
