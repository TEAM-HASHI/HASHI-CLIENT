import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { LoadingScreen } from '@/shared/components/loadingScreen'

const { loadAnimation } = vi.hoisted(() => ({ loadAnimation: vi.fn() }))

vi.mock('lottie-web/build/player/lottie_light', () => ({
  default: { loadAnimation },
}))

describe('LoadingScreen', () => {
  afterEach(() => {
    cleanup()
    loadAnimation.mockReset()
  })

  it('renders the default loading message as a polite status', () => {
    render(<LoadingScreen />)

    const status = screen.getByRole('status')
    const loadingRoot = status.closest('[aria-busy="true"]')

    expect(status).toHaveTextContent('맛있는 예약을 준비하고 있어요.')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(loadingRoot).toBeTruthy()
  })

  it('renders a custom loading message', () => {
    render(<LoadingScreen message="정보를 불러오고 있어요" />)

    expect(screen.getByRole('status')).toHaveTextContent(
      '정보를 불러오고 있어요',
    )
  })
  it('keeps the loading status visible when the animation fails to initialize', async () => {
    loadAnimation.mockImplementationOnce(() => {
      throw new Error('Animation initialization failed')
    })
    render(<LoadingScreen />)

    await waitFor(() => expect(loadAnimation).toHaveBeenCalledOnce())

    expect(screen.getByRole('status')).toHaveTextContent(
      '맛있는 예약을 준비하고 있어요.',
    )
  })

  it('destroys the animation when the loading screen unmounts', async () => {
    const destroy = vi.fn()
    loadAnimation.mockReturnValue({ destroy })
    const { unmount } = render(<LoadingScreen />)

    await waitFor(() => expect(loadAnimation).toHaveBeenCalledOnce())
    unmount()

    expect(destroy).toHaveBeenCalledOnce()
  })
})
