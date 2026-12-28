import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { MagazineDetailPage } from '@/pages/magazineDetail/MagazineDetailPage'
import { refreshExpiringAccessToken, request } from '@/shared/api/request'
import { HttpStatusError } from '@/shared/api/apiError'
import { clearAuthSession, setAccessToken } from '@/shared/auth/authSession'
import { NATIVE_BACK_EVENT } from '@/shared/navigation/nativeNavigation'

const params = vi.hoisted(() => ({ magazineId: '1' }))
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>(
    'react-router-dom',
  )),
  useParams: () => params,
}))
vi.mock('@/shared/api/request', () => ({
  refreshExpiringAccessToken: vi.fn(),
  request: vi.fn(),
}))
vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({ startKakaoOAuth: vi.fn() }),
}))

const detail = {
  magazineId: 1,
  title: '서버 매거진',
  content: '서버 본문',
  hashtags: ['도쿄'],
  createdAt: '2026-10-17T10:00:00',
  liked: false,
  likeCount: 10,
  cardNewsImageUrls: ['https://example.com/cover.jpg'],
  restaurants: [],
}
const renderPage = () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 30_000 },
      mutations: { retry: false },
    },
  })
  const ui = () => (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MagazineDetailPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return { ...render(ui()), ui }
}
beforeEach(() => {
  vi.stubEnv('DEV', false)
  params.magazineId = '1'
  vi.mocked(request).mockResolvedValue(detail)
  setAccessToken('account-a')
})
afterEach(() => {
  cleanup()
  clearAuthSession()
  vi.resetAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('keeps the article visible and restores the viewer like state on retry', async () => {
  vi.mocked(refreshExpiringAccessToken).mockRejectedValueOnce(
    new HttpStatusError(503),
  )
  vi.mocked(request)
    .mockResolvedValueOnce(detail)
    .mockResolvedValue({ ...detail, liked: true })
  renderPage()

  expect(await screen.findByText('서버 본문')).toBeVisible()
  expect(screen.queryByRole('button', { name: /매거진 좋아요/ })).toBeNull()
  fireEvent.click(
    screen.getByRole('button', { name: '좋아요 상태 다시 불러오기' }),
  )
  expect(
    await screen.findByRole('button', { name: /좋아요 취소/ }),
  ).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('서버 본문')).toBeVisible()
})

it.each(['header', 'app'])(
  'uses the magazine list fallback for %s back without previous history',
  async (source) => {
    vi.spyOn(window.history, 'state', 'get').mockReturnValue({ idx: 0 })
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'HASHINavigation/1',
    )
    vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter
          initialEntries={[{ pathname: '/magazines/1', key: 'replaced-entry' }]}
        >
          <Routes>
            <Route path="/magazines/1" element={<MagazineDetailPage />} />
            <Route path="/magazines" element={<p>Magazine list</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await screen.findByText('서버 매거진')
    if (source === 'header') {
      fireEvent.click(
        screen.getByRole('button', { name: '매거진 목록으로 돌아가기' }),
      )
    } else {
      fireEvent(
        window,
        new CustomEvent(NATIVE_BACK_EVENT, { cancelable: true }),
      )
    }
    expect(screen.getByText('Magazine list')).toBeInTheDocument()
  },
)

it('returns to the real previous entry rather than the magazine list', async () => {
  vi.spyOn(window.history, 'state', 'get').mockReturnValue({ idx: 1 })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/', '/magazines/1']}>
        <Routes>
          <Route path="/" element={<p>Previous home</p>} />
          <Route path="/magazines/1" element={<MagazineDetailPage />} />
          <Route path="/magazines" element={<p>Magazine list</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  fireEvent.click(
    await screen.findByRole('button', { name: '매거진 목록으로 돌아가기' }),
  )
  expect(screen.getByText('Previous home')).toBeInTheDocument()
})

it('restores the magazine scroll after opening a linked restaurant and going back', async () => {
  vi.mocked(request).mockResolvedValue({
    ...detail,
    restaurants: [{ restaurantId: 10, name: '테스트 식당' }],
  })
  const scrollTo = vi.fn()
  const Restaurant = () => {
    const navigate = useNavigate()
    return <button onClick={() => navigate(-1)}>뒤로가기</button>
  }

  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter
        initialEntries={[{ pathname: '/magazines/1', key: 'article' }]}
      >
        <div data-page-scroll="">
          <Routes>
            <Route path="/magazines/1" element={<MagazineDetailPage />} />
            <Route path="/restaurants/10" element={<Restaurant />} />
          </Routes>
        </div>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const scroller = container.querySelector<HTMLElement>('[data-page-scroll]')!
  scroller.scrollTo = scrollTo
  const link = await screen.findByRole('link', {
    name: '테스트 식당 상세 보기',
  })
  scroller.scrollTop = 640
  fireEvent.click(link)
  scroller.scrollTop = 0
  fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))

  await waitFor(() =>
    expect(scrollTo).toHaveBeenCalledWith({ top: 640, behavior: 'auto' }),
  )
})

it('opens the login gate without changing likes or sending a mutation', async () => {
  clearAuthSession()
  renderPage()
  const button = await screen.findByRole('button', { name: /매거진 좋아요/ })
  fireEvent.click(button)
  expect(button).toHaveAttribute('aria-pressed', 'false')
  expect(button).toHaveTextContent('10')
  expect(
    screen.getByRole('dialog', { name: '로그인 안내' }),
  ).toBeInTheDocument()
  expect(
    vi.mocked(request).mock.calls.every(([, options]) => !options?.method),
  ).toBe(true)
})

it('optimistically updates once for immediate repeated clicks and rolls back on failure', async () => {
  let rejectLike!: (error: Error) => void
  vi.mocked(request).mockImplementation(async (_path, options) => {
    if (options?.method)
      return new Promise((_resolve, reject) => {
        rejectLike = reject
      })
    return detail
  })
  renderPage()
  const button = await screen.findByRole('button', { name: /매거진 좋아요/ })
  act(() => {
    fireEvent.click(button)
    fireEvent.click(button)
  })
  await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'))
  expect(button).toHaveTextContent('11')
  expect(
    vi.mocked(request).mock.calls.filter(([, options]) => options?.method),
  ).toHaveLength(1)
  await act(async () => {
    rejectLike(new Error('failed'))
  })
  await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'false'))
  expect(button).toHaveTextContent('10')
})

it('reconciles with server counts and sends DELETE for an existing like', async () => {
  let liked = false
  vi.mocked(request).mockImplementation(async (_path, options) => {
    if (options?.method) {
      liked = options.method === 'post'
      return { magazineId: 1, liked, likeCount: liked ? 25 : 24 }
    }
    return { ...detail, liked, likeCount: liked ? 25 : 24 }
  })
  renderPage()
  fireEvent.click(await screen.findByRole('button', { name: /매거진 좋아요/ }))
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: /좋아요 취소/ }),
    ).toHaveTextContent('25'),
  )
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /좋아요 취소/ })).toBeEnabled(),
  )
  fireEvent.click(screen.getByRole('button', { name: /좋아요 취소/ }))
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: /매거진 좋아요/ }),
    ).toHaveTextContent('24'),
  )
  expect(request).toHaveBeenCalledWith(
    '/api/v1/magazines/1/likes',
    expect.objectContaining({ method: 'delete' }),
  )
})

it('keeps an in-flight like active during same-session token refresh', async () => {
  let resolveLike!: (value: unknown) => void
  let signal: AbortSignal | null | undefined
  let liked = false
  vi.mocked(request).mockImplementation(async (_path, options) => {
    if (options?.method) {
      signal = options.signal
      return new Promise((resolve) => {
        resolveLike = resolve
      })
    }
    return { ...detail, liked, likeCount: liked ? 25 : 10 }
  })
  renderPage()
  fireEvent.click(await screen.findByRole('button', { name: /매거진 좋아요/ }))
  await waitFor(() => expect(resolveLike).toBeTypeOf('function'))
  act(() => setAccessToken('refreshed-token'))
  expect(signal?.aborted).toBe(false)
  expect(screen.getByRole('button', { name: /좋아요 취소/ })).toBeDisabled()
  await act(async () => {
    liked = true
    resolveLike({ magazineId: 1, liked: true, likeCount: 25 })
  })
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: /좋아요 취소/ }),
    ).toHaveTextContent('25'),
  )
})

it('does not apply a late like response to a different magazine', async () => {
  let resolveLike!: (value: unknown) => void
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method)
      return new Promise((resolve) => {
        resolveLike = resolve
      })
    return { ...detail, magazineId: path.endsWith('/2') ? 2 : 1 }
  })
  const { rerender, ui } = renderPage()
  fireEvent.click(await screen.findByRole('button', { name: /매거진 좋아요/ }))
  await waitFor(() => expect(resolveLike).toBeTypeOf('function'))
  params.magazineId = '2'
  rerender(ui())
  await screen.findByRole('button', { name: /매거진 좋아요/ })
  await act(async () => {
    resolveLike({ magazineId: 1, liked: true, likeCount: 99 })
  })
  expect(
    screen.getByRole('button', { name: /매거진 좋아요/ }),
  ).toHaveTextContent('10')
})

it('refetches an aborted optimistic like when returning within the cache stale time', async () => {
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method)
      return new Promise((_resolve, reject) => {
        options.signal?.addEventListener(
          'abort',
          () => reject(new DOMException('Aborted', 'AbortError')),
          { once: true },
        )
      })
    return { ...detail, magazineId: path.endsWith('/2') ? 2 : 1 }
  })
  const { rerender, ui } = renderPage()
  fireEvent.click(await screen.findByRole('button', { name: /매거진 좋아요/ }))
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: /좋아요 취소/ }),
    ).toHaveTextContent('11'),
  )
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      '/api/v1/magazines/1/likes',
      expect.objectContaining({ method: 'post' }),
    ),
  )
  params.magazineId = '2'
  rerender(ui())
  await screen.findByRole('button', { name: /매거진 좋아요/ })
  params.magazineId = '1'
  rerender(ui())
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: /매거진 좋아요/ }),
    ).toHaveTextContent('10'),
  )
  expect(
    vi
      .mocked(request)
      .mock.calls.filter(([path]) => path === '/api/v1/magazines/1'),
  ).toHaveLength(2)
})

it.each(['account-b', 'account-a'])(
  'does not apply an old response after logging out and logging in with %s',
  async (token) => {
    let resolveLike!: (value: unknown) => void
    vi.mocked(request).mockImplementation(async (_path, options) => {
      if (options?.method)
        return new Promise((resolve) => {
          resolveLike = resolve
        })
      return detail
    })
    renderPage()
    fireEvent.click(
      await screen.findByRole('button', { name: /매거진 좋아요/ }),
    )
    await waitFor(() => expect(resolveLike).toBeTypeOf('function'))
    act(() => {
      clearAuthSession()
      setAccessToken(token)
    })
    await screen.findByRole('button', { name: /매거진 좋아요/ })
    await act(async () => {
      resolveLike({ magazineId: 1, liked: true, likeCount: 99 })
    })
    expect(
      screen.getByRole('button', { name: /매거진 좋아요/ }),
    ).toHaveTextContent('10')
  },
)

it.each([404, 500])(
  'handles a %s detail failure without showing preview content',
  async (status) => {
    vi.mocked(request).mockRejectedValueOnce(new HttpStatusError(status))
    renderPage()
    if (status === 404) {
      expect(
        await screen.findByText('매거진을 찾을 수 없습니다.'),
      ).toBeInTheDocument()
    } else {
      fireEvent.click(await screen.findByRole('button', { name: '다시 시도' }))
      expect(await screen.findByText('서버 본문')).toBeInTheDocument()
    }
  },
)
