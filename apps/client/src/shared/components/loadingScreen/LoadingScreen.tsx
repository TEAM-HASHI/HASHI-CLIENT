import type { AnimationItem } from 'lottie-web'
import {
  useEffect,
  useRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react'

import { cn } from '@/shared/utils'

export interface LoadingScreenProps extends Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> {
  message?: ReactNode
}

export const LoadingScreen = ({
  message = '맛있는 예약을 준비하고 있어요.',
  className,
  ...props
}: LoadingScreenProps) => {
  const animationContainer = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = animationContainer.current
    if (!container) return

    let disposed = false
    let animation: AnimationItem | undefined
    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    const loadAnimation = async () => {
      const [player, data] = await Promise.all([
        import('lottie-web/build/player/lottie_light'),
        import('@/shared/assets/images/loading-animation.json'),
      ])
      if (disposed) return

      animation = player.default.loadAnimation({
        container,
        renderer: 'svg',
        rendererSettings: { viewBoxSize: '128 200 256 200' },
        loop: !reducedMotion,
        autoplay: !reducedMotion,
        animationData: structuredClone(data.default),
      })
    }

    void loadAnimation().catch(() => {
      // The status message remains visible if the animation cannot load.
    })

    return () => {
      disposed = true
      animation?.destroy()
    }
  }, [])

  return (
    <div
      aria-busy="true"
      data-back-preview-loading=""
      className={cn(
        'flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-white px-5 text-center',
        className,
      )}
      {...props}
    >
      <div className="flex w-full -translate-y-7.5 flex-col items-center gap-5.5">
        <div
          ref={animationContainer}
          aria-hidden="true"
          className="pointer-events-none h-45 w-57.5 max-w-full shrink-0"
        />
        <p
          className="typo-long-body-1 text-black"
          role="status"
          aria-live="polite"
        >
          {message}
        </p>
      </div>
    </div>
  )
}
