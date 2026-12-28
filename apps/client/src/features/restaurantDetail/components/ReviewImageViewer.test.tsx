import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ReviewImageViewer } from '@/features/restaurantDetail/components/ReviewImageViewer'

describe('ReviewImageViewer', () => {
  afterEach(() => {
    cleanup()
    document.documentElement.style.overflow = ''
  })

  it('opens the initially selected review image', () => {
    render(
      <ReviewImageViewer
        imageUrls={['/review-1.jpg', '/review-2.jpg']}
        initialIndex={1}
        review={{
          id: 'review-1',
          reviewerName: '하시유저',
          rating: 4,
          date: '2026.11.23',
          content: '사진과 함께 확인하는 리뷰 본문입니다.',
          images: ['/review-1.jpg', '/review-2.jpg'],
          keywords: ['STAFF_IS_KIND'],
        }}
        onClose={vi.fn()}
        open
      />,
    )

    const currentImageFrame = screen
      .getAllByRole('group')
      .find((slide) => slide.getAttribute('data-current') === 'true')
      ?.querySelector('[data-testid="review-image-viewer-image"]')
    expect(currentImageFrame?.querySelector('img')).toHaveAttribute(
      'src',
      '/review-2.jpg',
    )
    expect(
      screen.getByRole('heading', { name: '하시유저' }),
    ).toBeInTheDocument()
    expect(screen.getByText('2026.11.23')).toBeInTheDocument()
    expect(
      screen.getByText('사진과 함께 확인하는 리뷰 본문입니다.'),
    ).toBeInTheDocument()
    expect(screen.getByText('친절해요')).toBeInTheDocument()
  })

  it('renders ImageFallback when viewer image fails to load', () => {
    render(
      <ReviewImageViewer
        imageUrls={['/review-1.jpg']}
        onClose={vi.fn()}
        open
      />,
    )

    const viewerImageContainer = screen.getByTestId('review-image-viewer-image')

    expect(
      viewerImageContainer.querySelector('[data-slot="image-fallback"]'),
    ).toBeNull()

    const viewerImage = viewerImageContainer.querySelector('img')
    expect(viewerImage).toBeInTheDocument()

    fireEvent.error(viewerImage as HTMLImageElement)

    expect(
      viewerImageContainer.querySelector('[data-slot="image-fallback"]'),
    ).toBeInTheDocument()
  })

  it('toggles zoom on the selected photo and resets it after reopening', () => {
    const props = { imageUrls: ['/review-1.jpg'], onClose: vi.fn() }
    const { rerender } = render(<ReviewImageViewer {...props} open />)
    const getTransform = () =>
      screen.getByTestId('review-image-viewer-image').querySelector('img')
        ?.parentElement
    const image = screen
      .getByTestId('review-image-viewer-image')
      .querySelector('img')!

    fireEvent.doubleClick(image)
    expect(getTransform()).toHaveStyle({
      transform: 'translate(0px, 0px) scale(2)',
    })
    fireEvent.doubleClick(image)
    expect(getTransform()).toHaveStyle({
      transform: 'translate(0px, 0px) scale(1)',
    })
    fireEvent.doubleClick(image)
    rerender(<ReviewImageViewer {...props} open={false} />)
    rerender(<ReviewImageViewer {...props} open />)
    expect(getTransform()).toHaveStyle({
      transform: 'translate(0px, 0px) scale(1)',
    })
  })

  it.each([2, 5, 6, 10])(
    'limits %i photos to six position sections',
    (total) => {
      render(
        <ReviewImageViewer
          imageUrls={Array.from(
            { length: total },
            (_, i) => `/review-${i}.jpg`,
          )}
          initialIndex={total - 1}
          onClose={vi.fn()}
          open
        />,
      )
      const position = screen.getByRole('status', {
        name: `${total} / ${total}`,
      })
      expect(position.children).toHaveLength(Math.min(total, 6))
      expect(position.lastElementChild).toHaveAttribute('data-current', 'true')
    },
  )

  it('opens at the newly selected photo after closing', () => {
    const props = {
      imageUrls: Array.from({ length: 10 }, (_, i) => `/review-${i}.jpg`),
      onClose: vi.fn(),
    }
    const { rerender } = render(
      <ReviewImageViewer {...props} initialIndex={8} open />,
    )
    rerender(<ReviewImageViewer {...props} open={false} />)
    rerender(<ReviewImageViewer {...props} initialIndex={2} open />)
    const position = screen.getByRole('status', { name: '3 / 10' })
    expect(position.children[1]).toHaveAttribute('data-current', 'true')
    expect(
      document.querySelector('[data-current="true"][role="group"] img'),
    ).toHaveAttribute('src', '/review-2.jpg')
  })

  it('locks background scroll while viewer is open and restores it when closed', async () => {
    const { rerender } = render(
      <ReviewImageViewer
        imageUrls={['/review-1.jpg']}
        onClose={vi.fn()}
        open
      />,
    )

    expect(document.documentElement.style.overflow).toBe('hidden')

    rerender(
      <ReviewImageViewer
        imageUrls={['/review-1.jpg']}
        onClose={vi.fn()}
        open={false}
      />,
    )

    await waitFor(() =>
      expect(document.documentElement.style.overflow).toBe(''),
    )
  })
})
