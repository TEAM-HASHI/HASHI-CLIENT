import { Carousel } from '@hashi/hds-ui'
import { useEffect, useState } from 'react'

import { ROUTES } from '@/app/router/path'
import type { EventBanner } from '@/pages/mypage/api/getEventBanners'

type Props = {
  banners: EventBanner[]
  onNavigate: (path: string) => void
}

const resolveLink = (url?: string | null) => {
  if (!url) return null
  try {
    const target = new URL(url)
    if (!['https:', 'http:'].includes(target.protocol)) return null
    if (
      target.origin === window.location.origin ||
      ['https://hashi.kr', 'https://www.hashi.kr'].includes(target.origin)
    ) {
      if (target.pathname.startsWith('//')) return null
      return {
        internal: true,
        href: target.pathname + target.search + target.hash,
      }
    }
    return { internal: false, href: target.href }
  } catch {
    return null
  }
}

const BannerSlides = ({ banners, onNavigate }: Props) => {
  const [index, setIndex] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [focused, setFocused] = useState(false)
  const [failed, setFailed] = useState<number[]>([])
  const items = banners.filter((item) => !failed.includes(item.bannerId))
  const count = items.length
  const current = Math.min(index, count - 1)

  useEffect(() => {
    if (!dragging) return
    const stopDragging = () => setDragging(false)
    window.addEventListener('pointerup', stopDragging)
    window.addEventListener('pointercancel', stopDragging)
    window.addEventListener('blur', stopDragging)
    return () => {
      window.removeEventListener('pointerup', stopDragging)
      window.removeEventListener('pointercancel', stopDragging)
      window.removeEventListener('blur', stopDragging)
    }
  }, [dragging])

  useEffect(() => {
    if (dragging || focused || count < 2) return
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (motion?.matches) return
    const timer = window.setTimeout(() => setIndex((current + 1) % count), 3000)
    return () => window.clearTimeout(timer)
  }, [current, count, dragging, focused])

  if (!count) return null
  return (
    <Carousel.Root
      aria-label="이벤트 배너"
      index={current}
      onIndexChange={setIndex}
      tabIndex={count > 1 ? 0 : undefined}
      aria-keyshortcuts={count > 1 ? 'ArrowLeft ArrowRight' : undefined}
      onKeyDown={(e) => {
        if (count < 2 || e.altKey || e.ctrlKey || e.metaKey) return
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        setIndex((current + (e.key === 'ArrowRight' ? 1 : count - 1)) % count)
      }}
      onPointerDown={() => setDragging(true)}
      onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
    >
      <Carousel.Viewport>
        <Carousel.Track className="gap-2">
          {items.map((banner, i) => {
            const target = resolveLink(banner.linkUrl)
            const label =
              target?.href === ROUTES.friendInvite
                ? '친구 초대'
                : `이벤트 배너 ${i + 1}`
            const image = (
              <img
                alt={label}
                className="block w-full rounded-[5px]"
                src={banner.imageUrl}
                draggable={false}
                onError={() => setFailed((prev) => [...prev, banner.bannerId])}
              />
            )
            return (
              <Carousel.Item key={banner.bannerId}>
                {!target ? (
                  image
                ) : target.internal ? (
                  <button
                    className="block w-full"
                    type="button"
                    onClick={() => onNavigate(target.href)}
                  >
                    {image}
                  </button>
                ) : (
                  <a
                    href={target.href}
                    className="block w-full"
                    rel="noreferrer"
                    target="_blank"
                  >
                    {image}
                  </a>
                )}
              </Carousel.Item>
            )
          })}
        </Carousel.Track>
      </Carousel.Viewport>
      <div className="mt-2.5 flex h-1.5 justify-center">
        {count === 1 ? (
          <span
            className="bg-warm-gray-300 size-1.5 rounded-full"
            aria-hidden="true"
          />
        ) : (
          <Carousel.Indicator
            activeDotClassName="bg-warm-gray-300"
            className="gap-1"
            dotClassName="bg-warm-gray-100 size-1.5"
            placement="inline"
          />
        )}
      </div>
    </Carousel.Root>
  )
}

export const MypageEventBanner = (props: Props) => (
  <BannerSlides
    key={props.banners.map((b) => b.bannerId + ':' + b.imageUrl).join('|')}
    {...props}
  />
)
