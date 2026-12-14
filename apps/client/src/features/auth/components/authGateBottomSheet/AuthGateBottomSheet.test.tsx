import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import {
  APPLE_AUTH_USER_AGENT,
  APPLE_LOGIN_ACTION,
} from '@hashi/mobile-webview-protocol/auth'

import { AuthGateBottomSheet } from '@/features/auth/components/authGateBottomSheet/AuthGateBottomSheet'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'

const motion = vi.hoisted(() => ({
  loaded: undefined as (() => void) | undefined,
  failed: undefined as (() => void) | undefined,
  play: vi.fn(),
  destroy: vi.fn(),
  goToAndStop: vi.fn(),
  load: vi.fn(),
}))
const startAppLogin = vi.hoisted(() => vi.fn())
vi.mock('@/features/auth/hooks/useAppLogin', () => ({
  useAppLogin: () => startAppLogin,
}))
vi.mock('lottie-web/build/player/lottie_light', () => ({
  default: { loadAnimation: motion.load },
}))

describe('AuthGateBottomSheet', () => {
  beforeEach(() => {
    motion.loaded = undefined
    motion.failed = undefined
    motion.load.mockImplementation(() => ({
      play: motion.play,
      destroy: motion.destroy,
      goToAndStop: motion.goToAndStop,
      isLoaded: true,
      totalFrames: 324,
      addEventListener: (name: string, callback: () => void) => {
        if (name === 'DOMLoaded') motion.loaded = callback
        if (name === 'error') motion.failed = callback
      },
    }))
  })
  afterEach(() => {
    cleanup()
    delete (Element.prototype as unknown as { getAnimations?: unknown })
      .getAnimations
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
    clearAuthSession()
    document.body.style.overflow = ''
  })

  it('renders login prompt and kakao button', () => {
    render(
      <AuthGateBottomSheet
        open
        onKakaoPress={vi.fn()}
        onOpenChange={vi.fn()}
      />,
    )

    expect(screen.getByText('간편하게 로그인하고')).toBeInTheDocument()
    expect(screen.getByText('일본 미식 여행을 즐겨보세요!')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '카카오로 로그인하기' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apple로 로그인' })).toBeNull()
  })

  it('starts Apple for the intended destination and keeps the Kakao action on supported iOS', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      `HASHIApp/1 ${APPLE_AUTH_USER_AGENT}`,
    )
    vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
    const onKakaoPress = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <MemoryRouter initialEntries={['/map']}>
        <AuthGateBottomSheet
          open
          appleRedirectTo="/reservations/anywhere"
          onKakaoPress={onKakaoPress}
          onOpenChange={onOpenChange}
        />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Apple로 로그인' }))
    expect(startAppLogin).toHaveBeenCalledExactlyOnceWith(
      APPLE_LOGIN_ACTION,
      '/reservations/anywhere',
    )
    expect(onKakaoPress).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '카카오로 로그인' }))
    expect(onKakaoPress).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: '닫기' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('hides a restored login prompt when the session becomes authenticated without losing the draft', async () => {
    render(
      <>
        <input aria-label="draft" defaultValue="unsaved" />
        <AuthGateBottomSheet
          open
          onKakaoPress={vi.fn()}
          onOpenChange={vi.fn()}
        />
      </>,
    )
    const input = screen.getByRole('textbox', { name: 'draft' })
    expect(
      screen.getByRole('dialog', { name: '로그인 안내' }),
    ).toBeInTheDocument()
    act(() => startAuthenticatedSession('restored-cookie-token'))
    fireEvent.animationEnd(screen.getByRole('dialog', { name: '로그인 안내' }))
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: '로그인 안내' }),
      ).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('textbox', { name: 'draft' })).toBe(input)
    expect(input).toHaveValue('unsaved')
  })

  it('calls onKakaoPress when kakao button is pressed', () => {
    const handleKakaoPress = vi.fn()

    render(
      <AuthGateBottomSheet
        open
        onKakaoPress={handleKakaoPress}
        onOpenChange={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '카카오로 로그인하기' }))

    expect(handleKakaoPress).toHaveBeenCalled()
  })
  it('plays once after opening and keeps the player until the closing animation finishes', async () => {
    let finishOpening!: () => void
    const finished = new Promise<void>((resolve) => {
      finishOpening = resolve
    })
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: () => [{ finished }],
    })
    const props = { onOpenChange: vi.fn(), onKakaoPress: vi.fn() }
    const { rerender } = render(<AuthGateBottomSheet {...props} open />)
    await waitFor(() => expect(motion.loaded).toBeDefined())
    act(() => motion.loaded?.())
    expect(motion.load).toHaveBeenCalledWith(
      expect.objectContaining({ loop: false, autoplay: false }),
    )
    expect(motion.play).not.toHaveBeenCalled()
    await act(async () => finishOpening())
    expect(motion.play).toHaveBeenCalledTimes(1)
    rerender(<AuthGateBottomSheet {...props} open />)
    expect(motion.play).toHaveBeenCalledTimes(1)
    rerender(<AuthGateBottomSheet {...props} open={false} />)
    expect(motion.destroy).not.toHaveBeenCalled()
    expect(
      screen.getByRole('dialog').querySelector('img'),
    ).not.toBeInTheDocument()
    fireEvent.animationEnd(screen.getByRole('dialog'))
    expect(motion.destroy).toHaveBeenCalledTimes(1)
    delete (Element.prototype as unknown as { getAnimations?: unknown })
      .getAnimations
  })

  it('does not start playback when closed before the opening animation ends', async () => {
    let finishOpening!: () => void
    const finished = new Promise<void>((resolve) => {
      finishOpening = resolve
    })
    Object.defineProperty(Element.prototype, 'getAnimations', {
      configurable: true,
      value: () => [{ finished }],
    })
    const props = { onOpenChange: vi.fn(), onKakaoPress: vi.fn() }
    const { rerender } = render(<AuthGateBottomSheet {...props} open />)
    await waitFor(() => expect(motion.loaded).toBeDefined())
    act(() => motion.loaded?.())
    rerender(<AuthGateBottomSheet {...props} open={false} />)
    await act(async () => finishOpening())
    expect(motion.play).not.toHaveBeenCalled()
    delete (Element.prototype as unknown as { getAnimations?: unknown })
      .getAnimations
  })
  it('shows the final frame without playback when reduced motion is enabled', async () => {
    let change!: () => void
    const media = {
      matches: true,
      addEventListener: vi.fn((_: string, listener: () => void) => {
        change = listener
      }),
      removeEventListener: vi.fn(),
    }
    vi.spyOn(window, 'matchMedia').mockReturnValue(
      media as unknown as MediaQueryList,
    )
    render(
      <AuthGateBottomSheet
        open
        onOpenChange={vi.fn()}
        onKakaoPress={vi.fn()}
      />,
    )
    await waitFor(() => expect(motion.loaded).toBeDefined())
    await act(async () => motion.loaded?.())
    expect(motion.goToAndStop).toHaveBeenCalledWith(323, true)
    expect(motion.play).not.toHaveBeenCalled()
    media.matches = false
    act(() => change())
    expect(motion.play).not.toHaveBeenCalled()
    media.matches = true
    act(() => change())
    expect(motion.goToAndStop).toHaveBeenCalledTimes(2)
  })

  it('restores the static illustration after a ready player fails', async () => {
    render(
      <AuthGateBottomSheet
        open
        onOpenChange={vi.fn()}
        onKakaoPress={vi.fn()}
      />,
    )
    await waitFor(() => expect(motion.failed).toBeDefined())
    await act(async () => motion.loaded?.())
    expect(
      screen.getByRole('dialog').querySelector('img'),
    ).not.toBeInTheDocument()
    act(() => motion.failed?.())
    expect(screen.getByRole('dialog').querySelector('img')).toBeInTheDocument()
  })

  it('restarts once when reopened before the closing animation finishes', async () => {
    const props = { onOpenChange: vi.fn(), onKakaoPress: vi.fn() }
    const { rerender } = render(<AuthGateBottomSheet {...props} open />)
    await waitFor(() => expect(motion.loaded).toBeDefined())
    await act(async () => motion.loaded?.())
    rerender(<AuthGateBottomSheet {...props} open={false} />)
    rerender(<AuthGateBottomSheet {...props} open />)
    await waitFor(() => expect(motion.load).toHaveBeenCalledTimes(2))
    await act(async () => motion.loaded?.())
    expect(motion.play).toHaveBeenCalledTimes(2)
    expect(motion.destroy).toHaveBeenCalledTimes(1)
  })

  it('restores the illustration if a replacement player fails on rapid reentry', async () => {
    const props = { onOpenChange: vi.fn(), onKakaoPress: vi.fn() }
    const { rerender } = render(<AuthGateBottomSheet {...props} open />)
    await waitFor(() => expect(motion.loaded).toBeDefined())
    await act(async () => motion.loaded?.())
    motion.load.mockImplementationOnce(() => {
      throw new Error('Player unavailable')
    })
    rerender(<AuthGateBottomSheet {...props} open={false} />)
    rerender(<AuthGateBottomSheet {...props} open />)
    await waitFor(() => expect(motion.load).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('dialog').querySelector('img')).toBeInTheDocument()
    expect(motion.destroy).toHaveBeenCalledTimes(1)
  })

  it('creates a new player on reentry', async () => {
    const props = { onOpenChange: vi.fn(), onKakaoPress: vi.fn() }
    const { rerender } = render(<AuthGateBottomSheet {...props} open />)
    await waitFor(() => expect(motion.loaded).toBeDefined())
    await act(async () => motion.loaded?.())
    rerender(<AuthGateBottomSheet {...props} open={false} />)
    fireEvent.animationEnd(screen.getByRole('dialog'))
    rerender(<AuthGateBottomSheet {...props} open />)
    await waitFor(() => expect(motion.load).toHaveBeenCalledTimes(2))
    await act(async () => motion.loaded?.())
    expect(motion.play).toHaveBeenCalledTimes(2)
    expect(motion.destroy).toHaveBeenCalledTimes(1)
  })
})
