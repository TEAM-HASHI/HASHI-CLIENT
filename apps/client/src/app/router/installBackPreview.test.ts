import { createBrowserRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import {
  getBackPreviewId,
  installBackPreview,
  subscribeBackPreviewSession,
} from '@/app/router/installBackPreview'
import {
  clearAuthSession,
  setAccessToken,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'
import { NATIVE_NAVIGATION_CHANNEL } from '@/shared/navigation/nativeNavigation'

const setup = (
  pathname = '/',
  userAgent = 'HASHINavigation/1 HASHIBackPreview/1',
) => {
  window.history.replaceState(null, '', pathname)
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  const messages: Array<{ type: string; id: string }> = []
  const bridge = {
    postMessage: (message: string) => messages.push(JSON.parse(message)),
  }
  vi.stubGlobal('ReactNativeWebView', bridge)
  const router = createBrowserRouter([{ path: '*' }])
  installBackPreview(router)
  return { router, messages }
}

const acknowledge = (id: string) =>
  window.dispatchEvent(
    new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
      detail: { type: 'preview-ready', id },
    }),
  )

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

it('records previews for successive ordinary pages and preserves caller state', async () => {
  const { router, messages } = setup()
  try {
    const first = router.navigate('/magazines')
    expect(router.state.location.pathname).toBe('/')
    const firstId = messages.at(-1)!.id
    acknowledge(firstId)
    await first
    const magazineKey = router.state.location.key

    const second = router.navigate('/magazines/2', { state: 'existing state' })
    const secondId = messages.at(-1)!.id
    acknowledge(secondId)
    await second
    expect(getBackPreviewId(magazineKey)).toBe(firstId)
    expect(getBackPreviewId(router.state.location.key)).toBe(secondId)
    expect(router.state.location.state).toBe('existing state')
  } finally {
    router.dispose()
  }
})

it.each([
  { source: '/mypage', path: '/profile/edit', state: undefined },
  {
    source: '/notifications',
    path: '/reservations/12/payment',
    state: { fromNotifications: true },
  },
])(
  'captures $source as the preview for $path',
  async ({ source, path, state }) => {
    const { router, messages } = setup(source)
    try {
      const navigation = router.navigate(path, { state })
      const capture = messages[0]
      expect(capture?.type).toBe('preview-capture')
      acknowledge(capture.id)
      await navigation
      expect(getBackPreviewId(router.state.location.key)).toBe(capture.id)
    } finally {
      router.dispose()
    }
  },
)

it('does not capture a preview for payment guidance outside the notification list', async () => {
  const { router, messages } = setup('/reservations/12')
  try {
    await router.navigate('/reservations/12/payment')
    expect(messages).toEqual([])
    expect(getBackPreviewId(router.state.location.key)).toBeNull()
  } finally {
    router.dispose()
  }
})

it('moves the preview on replace without evicting the previous screen after repeated replaces', async () => {
  const { router, messages } = setup()
  try {
    const list = router.navigate('/magazines')
    const homePreview = messages.at(-1)!.id
    acknowledge(homePreview)
    await list
    const listKey = router.state.location.key

    const detail = router.navigate('/magazines/2')
    const listPreview = messages.at(-1)!.id
    acknowledge(listPreview)
    await detail

    const replacedKeys: string[] = []
    for (let revision = 0; revision < 8; revision++) {
      replacedKeys.push(router.state.location.key)
      await router.navigate(`?revision=${revision}`, { replace: true })
    }

    expect(getBackPreviewId(listKey)).toBe(homePreview)
    expect(getBackPreviewId(router.state.location.key)).toBe(listPreview)
    expect(replacedKeys.map(getBackPreviewId)).toEqual(Array(8).fill(null))
  } finally {
    router.dispose()
  }
})

it('does not wait for image capture on query changes, replacements or form entry', async () => {
  const { router, messages } = setup('/magazines')
  try {
    await router.navigate('?filter=1')
    await router.navigate('/search', { replace: true })
    await router.navigate('/saved/collections/new')
    expect(messages).toEqual([])
    expect(router.state.location.pathname).toBe('/saved/collections/new')
  } finally {
    router.dispose()
  }
})

it('continues without a preview when capture times out', async () => {
  vi.useFakeTimers()
  const { router, messages } = setup()
  try {
    const navigation = router.navigate('/saved')
    await vi.runAllTimersAsync()
    await navigation
    acknowledge(messages[0].id)
    expect(router.state.location.pathname).toBe('/saved')
    expect(getBackPreviewId(router.state.location.key)).toBeNull()
  } finally {
    router.dispose()
  }
})

it('opens the next page immediately when native skips the preview', async () => {
  vi.useFakeTimers()
  const { router, messages } = setup()
  try {
    const navigation = router.navigate('/magazines')
    window.dispatchEvent(
      new CustomEvent(NATIVE_NAVIGATION_CHANNEL, {
        detail: { type: 'preview-skipped', id: messages[0].id },
      }),
    )
    await navigation
    expect(router.state.location.pathname).toBe('/magazines')
    expect(getBackPreviewId(router.state.location.key)).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    router.dispose()
  }
})

it('releases a superseded capture wait and navigates only to the latest destination', async () => {
  vi.useFakeTimers()
  const { router, messages } = setup()
  try {
    const older = router.navigate('/magazines')
    const latest = router.navigate('/saved')
    expect(vi.getTimerCount()).toBe(1)
    await older
    acknowledge(messages[0].id)
    expect(router.state.location.pathname).toBe('/')

    acknowledge(messages[1].id)
    await latest
    expect(router.state.location.pathname).toBe('/saved')
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    router.dispose()
  }
})

it('does not resume a waiting tap after the browser history already moved', async () => {
  const { router, messages } = setup()
  try {
    const navigation = router.navigate('/magazines')
    window.history.replaceState({ idx: 1, key: 'another-entry' }, '', '/search')
    acknowledge(messages[0].id)
    await navigation

    expect(window.location.pathname).toBe('/search')
  } finally {
    router.dispose()
  }
})

it('clears old and in-flight previews on session expiry but not routine token refresh', async () => {
  startAuthenticatedSession('initial', 1)
  const { router, messages } = setup()
  const unsubscribe = subscribeBackPreviewSession()
  try {
    const first = router.navigate('/magazines')
    acknowledge(messages[0].id)
    await first
    const previousKey = router.state.location.key

    setAccessToken('refreshed', 1)
    expect(getBackPreviewId(previousKey)).toBe(messages[0].id)
    expect(messages.map(({ type }) => type)).toEqual(['preview-capture'])

    const next = router.navigate('/magazines/2')
    const pendingCapture = messages[1].id
    clearAuthSession('expired')
    expect(messages.at(-1)?.type).toBe('preview-clear')
    acknowledge(pendingCapture)
    await next

    expect(router.state.location.pathname).toBe('/magazines/2')
    expect(getBackPreviewId(previousKey)).toBeNull()
    expect(getBackPreviewId(router.state.location.key)).toBeNull()
  } finally {
    unsubscribe?.()
    router.dispose()
  }
})

it.each([
  ['/saved/collections/new', 'HASHINavigation/1 HASHIBackPreview/1'],
  ['/', 'HASHINavigation/1'],
])(
  'does not capture protected pages or Android (%s, %s)',
  async (source, ua) => {
    const { router, messages } = setup(source, ua)
    try {
      await router.navigate('/magazines')
      expect(messages).toEqual([])
      expect(router.state.location.pathname).toBe('/magazines')
    } finally {
      router.dispose()
    }
  },
)
