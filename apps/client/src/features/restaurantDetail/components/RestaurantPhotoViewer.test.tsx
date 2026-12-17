import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RestaurantPhotoViewer } from '@/features/restaurantDetail/components/RestaurantPhotoViewer'

const photos = Array.from({ length: 8 }, (_, index) => ({
  id: String(index),
  thumbnailUrl: `/small-${index}.png`,
  imageUrl: `/large-${index}.png`,
  width: 800,
  height: 600,
}))
const props = {
  photos,
  total: 45,
  initialIndex: 2,
  hasMore: false,
  isLoading: false,
  isError: false,
  onLoadMore: vi.fn(),
  onClose: vi.fn(),
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('RestaurantPhotoViewer', () => {
  it('opens at the selected photo with six section indicators', () => {
    render(<RestaurantPhotoViewer {...props} />)
    expect(
      screen.getByRole('dialog', { name: '식당 사진 상세보기' }),
    ).toBeInTheDocument()
    expect(document.querySelector('[data-current="true"] img')).toHaveAttribute(
      'src',
      '/large-2.png',
    )
    expect(screen.getByLabelText('3 / 45').children).toHaveLength(6)
  })
  it.each([1, 2])(
    'only shows indicators for multiple photos and preserves closing (%i photos)',
    (total) => {
      render(
        <RestaurantPhotoViewer
          {...props}
          photos={photos.slice(0, total)}
          total={total}
          initialIndex={0}
        />,
      )
      const indicator = screen.queryByLabelText(`1 / ${total}`, {
        selector: ':not([aria-roledescription="slide"])',
      })
      if (total === 1) expect(indicator).toBeNull()
      else expect(indicator?.children).toHaveLength(total)
      fireEvent.click(
        screen.getByRole('button', { name: '사진 상세보기 닫기' }),
      )
      expect(props.onClose).toHaveBeenCalled()
    },
  )
  it('preserves the page position without a second manual body scroll lock', () => {
    vi.stubGlobal('scrollY', 240)
    const initialStyles = document.body.style.cssText
    const { unmount } = render(<RestaurantPhotoViewer {...props} />)
    unmount()
    expect(document.body.style.cssText).toBe(initialStyles)
    expect(window.scrollY).toBe(240)
  })
})
