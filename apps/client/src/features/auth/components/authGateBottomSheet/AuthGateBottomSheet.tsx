import { BottomSheet } from '@hashi/hds-ui'
import type { AnimationItem } from 'lottie-web'
import { useEffect, useRef, useState } from 'react'

import loginImage from '@/shared/assets/images/login-redesign.svg'
import { KakaoStartButton } from '@/shared/components/kakaoStartButton'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'

type AuthGateBottomSheetProps = {
  open: boolean
  portalContainer?: HTMLElement | null
  onOpenChange: (open: boolean) => void
  onKakaoPress: () => void
}

export const AuthGateBottomSheet = ({
  open,
  portalContainer,
  onOpenChange,
  onKakaoPress,
}: AuthGateBottomSheetProps) => {
  const { isAuthenticated } = useAuthStatus()
  const isOpen = open && !isAuthenticated
  return (
    <BottomSheet
      aria-label="로그인 안내"
      portalContainer={portalContainer}
      className="rounded-t-[20px]"
      overlayClassName="bg-[#1d1d1d]/[0.69]"
      open={isOpen}
      onOpenChange={onOpenChange}
      showCloseButton={false}
      showHandle={false}
    >
      <div className="relative h-96.75">
        <p className="absolute inset-x-1 top-[31px] text-black">
          <span className="typo-body-1 block leading-[29px] font-normal">
            간편하게 로그인하고
          </span>
          <span className="typo-header-3 block leading-[1.5]">
            일본 미식 여행을 즐겨보세요!
          </span>
        </p>
        <LoginGraphic play={isOpen} />
        <KakaoStartButton
          className="absolute top-[300px] left-1/2 -translate-x-1/2"
          onPress={onKakaoPress}
        >
          카카오로 로그인하기
        </KakaoStartButton>
      </div>
    </BottomSheet>
  )
}

const LoginGraphic = ({ play }: { play: boolean }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const animationRef = useRef<AnimationItem | undefined>(undefined)

  useEffect(
    () => () => {
      animationRef.current?.destroy()
      animationRef.current = undefined
    },
    [],
  )

  useEffect(() => {
    const container = containerRef.current
    if (!play || !container) return

    animationRef.current?.destroy()
    animationRef.current = undefined
    let disposed = false
    let animation: AnimationItem | undefined
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const stopAtEnd = () => {
      if (reducedMotion.matches && animation?.isLoaded) {
        animation.goToAndStop(animation.totalFrames - 1, true)
      }
    }
    const entering =
      container.closest('[role="dialog"]')?.getAnimations?.() ?? []
    const opened = Promise.all(
      entering.map((item) => item.finished.catch(() => undefined)),
    )

    const load = async () => {
      try {
        const [lottie, data] = await Promise.all([
          import('lottie-web/build/player/lottie_light'),
          import('@/shared/assets/images/login-chopsticks.json'),
        ])
        if (disposed) return
        animation = lottie.default.loadAnimation({
          container,
          renderer: 'svg',
          loop: false,
          autoplay: false,
          animationData: structuredClone(data.default),
        })
        animationRef.current = animation
        animation.addEventListener('DOMLoaded', () => {
          if (disposed) return
          setReady(true)
          void opened.then(() => {
            if (disposed) return
            if (reducedMotion.matches) stopAtEnd()
            else animation?.play()
          })
        })
        const showFallback = () => {
          if (!disposed) setReady(false)
        }
        animation.addEventListener('data_failed', showFallback)
        animation.addEventListener('error', showFallback)
      } catch {
        // Keep the original illustration when the player cannot load.
        if (!disposed) setReady(false)
      }
    }
    reducedMotion.addEventListener('change', stopAtEnd)
    void load()
    return () => {
      disposed = true
      reducedMotion.removeEventListener('change', stopAtEnd)
    }
  }, [play])

  return (
    <>
      {!ready && (
        <img
          alt=""
          aria-hidden="true"
          className="absolute top-20 left-[calc(50%-5.5px)] h-[181px] w-[244px] -translate-x-1/2"
          width={244}
          height={181}
          src={loginImage}
        />
      )}
      <div
        ref={containerRef}
        aria-hidden="true"
        className="absolute -inset-x-5 top-[65px] h-50"
        style={{ visibility: ready ? 'visible' : 'hidden' }}
      />
    </>
  )
}
