import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MypageEventBanner } from '@/pages/mypage/components/MypageEventBanner'
import { getEventBanners } from '@/pages/mypage/api/getEventBanners'
import { request } from '@/shared/api/request'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))
const banners = Array.from({ length: 6 }, (_, i) => ({
  bannerId: i + 1,
  imageUrl: 'https://example.com/' + i + '.png',
}))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
describe('마이페이지 이벤트 배너', () => {
  it.each([0, 1, 5, 6])(
    '%i개 응답에서 순서대로 최대 5개를 노출한다',
    async (count) => {
      vi.mocked(request).mockResolvedValue({ banners: banners.slice(0, count) })
      const items = await getEventBanners()
      expect(request).toHaveBeenCalledWith('/api/v1/event-banners')
      expect(items).toEqual(banners.slice(0, Math.min(count, 5)))
      render(<MypageEventBanner banners={items} onNavigate={vi.fn()} />)
      expect(screen.queryAllByRole('img')).toHaveLength(Math.min(count, 5))
      if (!count) expect(screen.queryByRole('region')).toBeNull()
    },
  )
  it('외부 링크만 새 탭에 열고 주소가 없거나 지원하지 않는 링크는 이동하지 않는다', () => {
    render(
      <MypageEventBanner
        banners={[
          { ...banners[0], linkUrl: 'https://example.com/event' },
          banners[1],
          { ...banners[2], linkUrl: 'javascript:alert(1)' },
        ]}
        onNavigate={vi.fn()}
      />,
    )
    expect(screen.getByRole('link')).toHaveAttribute('target', '_blank')
    expect(screen.getByRole('link')).toHaveAttribute('rel', 'noreferrer')
    expect(screen.queryByRole('button')).toBeNull()
  })
  it('실패한 이미지만 제거하고 하나도 남지 않으면 영역을 숨긴다', () => {
    render(
      <MypageEventBanner banners={banners.slice(0, 2)} onNavigate={vi.fn()} />,
    )
    fireEvent.error(screen.getAllByRole('img')[0])
    expect(screen.getByRole('img')).toHaveAttribute('src', banners[1].imageUrl)
    fireEvent.error(screen.getByRole('img'))
    expect(screen.queryByRole('region')).toBeNull()
  })
  it('드래그 중 멈추고 놓으면 3초 후 전환하며 마지막에서 처음으로 돌아간다', () => {
    vi.useFakeTimers()
    render(
      <MypageEventBanner banners={banners.slice(0, 2)} onNavigate={vi.fn()} />,
    )
    const slides = screen.getAllByRole('group')
    const region = screen.getByRole('region')
    const tick = (ms: number) =>
      act(() => {
        vi.advanceTimersByTime(ms)
      })
    fireEvent.pointerDown(region)
    tick(4000)
    fireEvent.pointerUp(region)
    tick(2999)
    expect(slides[0]).toHaveAttribute('data-current')
    tick(1)
    expect(slides[1]).toHaveAttribute('data-current')
    tick(3000)
    expect(slides[0]).toHaveAttribute('data-current')
  })
  it('영역 밖으로 드래그해도 멈추고 영역 밖에서 놓으면 자동 순환을 재개한다', () => {
    vi.useFakeTimers()
    render(
      <MypageEventBanner banners={banners.slice(0, 2)} onNavigate={vi.fn()} />,
    )
    const region = screen.getByRole('region')
    const slides = screen.getAllByRole('group')
    fireEvent.pointerDown(region)
    fireEvent.pointerLeave(region)
    act(() => vi.advanceTimersByTime(4000))
    expect(slides[0]).toHaveAttribute('data-current')
    fireEvent.pointerUp(window)
    act(() => vi.advanceTimersByTime(2999))
    expect(slides[0]).toHaveAttribute('data-current')
    act(() => vi.advanceTimersByTime(1))
    expect(slides[1]).toHaveAttribute('data-current')
  })
  it('링크와 자동 재생 없이도 키보드로 모든 배너를 순환한다', () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true })),
    )
    const onNavigate = vi.fn()
    render(
      <MypageEventBanner
        banners={banners.slice(0, 2)}
        onNavigate={onNavigate}
      />,
    )
    const region = screen.getByRole('region')
    const slides = screen.getAllByRole('group')
    expect(region).toHaveAttribute('tabindex', '0')
    act(() => vi.advanceTimersByTime(4000))
    expect(slides[0]).toHaveAttribute('data-current')
    fireEvent.keyDown(region, { key: 'ArrowRight' })
    expect(slides[1]).toHaveAttribute('data-current')
    fireEvent.keyDown(region, { key: 'ArrowRight' })
    expect(slides[0]).toHaveAttribute('data-current')
    fireEvent.keyDown(region, { key: 'ArrowLeft' })
    expect(slides[1]).toHaveAttribute('data-current')
    expect(onNavigate).not.toHaveBeenCalled()
  })
})
