import { CancelIcon } from '@hashi/hds-icons'
import { BottomSheet } from '@hashi/hds-ui'
import type { AnimationItem } from 'lottie-web'
import { useEffect, useRef, useState } from 'react'

import { AppLoginButtons } from '@/features/auth/components/appLoginButtons/AppLoginButtons'
import loginImage from '@/shared/assets/images/login-redesign.svg'
import { supportsAppAppleLogin } from '@/shared/auth/appAuthChannel'
import { KakaoStartButton } from '@/shared/components/kakaoStartButton'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'

type AuthGateBottomSheetProps = {
  open: boolean
  portalContainer?: HTMLElement | null
  onOpenChange: (open: boolean) => void
  onKakaoPress: () => void
  appleRedirectTo?: string
}

export const AuthGateBottomSheet = ({
  open,
  portalContainer,
  onOpenChange,
  onKakaoPress,
  appleRedirectTo,
}: AuthGateBottomSheetProps) => {
  const { isAuthenticated } = useAuthStatus()
  const isOpen = open && !isAuthenticated
  const supportsApple = supportsAppAppleLogin()
  return (
    <BottomSheet
      aria-label="로그인 안내"
      portalContainer={portalContainer}
      className={
        supportsApple
          ? 'max-h-dvh overflow-y-auto rounded-t-[10px] pb-0'
          : 'rounded-t-[20px]'
      }
      overlayClassName="bg-[#1d1d1d]/[0.69]"
      open={isOpen}
      onOpenChange={onOpenChange}
      showCloseButton={false}
      showHandle={false}
    >
      {supportsApple ? (
        <div className="flex flex-col items-center pt-[26px] pb-[max(var(--safe-area-bottom,0px),calc(52px-var(--app-ios-native-safe-area-bottom,0px)))]">
          <div className="relative z-10 mx-[5px] flex min-h-16 items-start self-stretch">
            <p className="min-w-0 flex-1 self-center break-keep text-[#000]">
              <span className="typo-body-1 block leading-[29px] font-normal">
                간편하게 로그인하고
              </span>
              <span className="typo-header-3 block leading-[1.5]">
                Hashi와 일본 미식 여행을 즐겨보세요!
              </span>
            </p>
            <button
              aria-label="닫기"
              className="text-cool-gray-900 relative size-6 shrink-0 rounded before:absolute before:-inset-2 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2"
              onClick={() => onOpenChange(false)}
              type="button"
            >
              <CancelIcon aria-hidden="true" className="size-6" />
            </button>
          </div>
          {/* The transparent top of the canvas can sit behind the title. */}
          <div className="relative -mx-5 -mt-4 mb-7 h-50 self-stretch overflow-hidden">
            <LoginGraphic inFlow play={isOpen} />
          </div>
          <AppLoginButtons
            appleRedirectTo={appleRedirectTo}
            onKakaoPress={onKakaoPress}
          />
        </div>
      ) : (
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
      )}
    </BottomSheet>
  )
}

const LoginGraphic = ({
  play,
  inFlow = false,
}: {
  play: boolean
  inFlow?: boolean
}) => {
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
          className={`absolute left-[calc(50%-5.5px)] h-[181px] w-[244px] -translate-x-1/2 ${inFlow ? 'top-[15px]' : 'top-20'}`}
          width={244}
          height={181}
          src={loginImage}
        />
      )}
      <div
        ref={containerRef}
        aria-hidden="true"
        className={
          inFlow ? 'absolute inset-0' : 'absolute -inset-x-5 top-[65px] h-50'
        }
        style={{ visibility: ready ? 'visible' : 'hidden' }}
      />
    </>
  )
}
