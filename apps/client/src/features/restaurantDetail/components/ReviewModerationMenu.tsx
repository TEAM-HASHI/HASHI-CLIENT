import { MenuIcon } from '@hashi/hds-icons'
import { showToast } from '@hashi/hds-ui'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { getReviewReportPath } from '@/app/router/routePaths'
import { ROUTES } from '@/app/router/path'
import { AuthGateBottomSheet } from '@/features/auth/components/authGateBottomSheet'
import { useKakaoOAuthStart } from '@/features/auth/hooks/useKakaoOAuthStart'
import { getPathFromLocation } from '@/features/auth/utils/authRedirect'
import { REVIEW_REPORT_DUPLICATE_MESSAGE } from '@/features/restaurantDetail/constants/restaurantReview'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import { cn } from '@/shared/utils'

interface ReviewModerationMenuProps {
  reviewId: string
  reviewerName: string
  restaurantId: string
  onBeforeReviewLogin?: () => void
  reported: boolean
  onBlock: () => void
}

export const ReviewModerationMenu = ({
  reviewId,
  reviewerName,
  restaurantId,
  onBeforeReviewLogin,
  reported,
  onBlock,
}: ReviewModerationMenuProps) => {
  const [open, setOpen] = useState(false)
  const [opensAbove, setOpensAbove] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [loginContainer, setLoginContainer] = useState<HTMLElement | null>(null)
  const menuId = useId()
  const menuRef = useRef<HTMLDivElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated } = useAuthStatus()
  const { startKakaoOAuth } = useKakaoOAuthStart()

  useLayoutEffect(() => {
    const trigger = triggerRef.current
    const popup = popupRef.current
    if (!open || !trigger || !popup) return

    // The page scroller excludes fixed actions. The map uses its own panel scroller.
    const scrollArea = trigger.closest('[data-page-scroll], .overflow-y-auto')
    const viewport = window.visualViewport
    const updatePlacement = () => {
      const anchor = trigger.getBoundingClientRect()
      const scrollBounds = scrollArea?.getBoundingClientRect()
      const viewportTop = viewport?.offsetTop ?? 0
      const viewportBottom =
        viewportTop + (viewport?.height ?? window.innerHeight)
      const top = Math.max(viewportTop, scrollBounds?.top ?? viewportTop)
      const bottom = Math.min(
        viewportBottom,
        scrollBounds?.bottom ?? viewportBottom,
      )
      const above = anchor.top - top
      const below = bottom - anchor.bottom
      setOpensAbove(
        below < popup.getBoundingClientRect().height && above > below,
      )
    }

    updatePlacement()
    window.addEventListener('scroll', updatePlacement, true)
    window.addEventListener('resize', updatePlacement)
    viewport?.addEventListener('resize', updatePlacement)
    return () => {
      window.removeEventListener('scroll', updatePlacement, true)
      window.removeEventListener('resize', updatePlacement)
      viewport?.removeEventListener('resize', updatePlacement)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target)
      )
        setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  const closeMenu = () => {
    setOpen(false)
    triggerRef.current?.focus({ preventScroll: true })
  }

  const loginFromReview = () => {
    onBeforeReviewLogin?.()
    const params = new URLSearchParams(location.search)
    params.set('reviewRestaurantId', restaurantId)
    startKakaoOAuth(`${location.pathname}?${params}${location.hash}`)
  }

  const handleAction = (action: 'block' | 'report') => {
    closeMenu()
    if (!isAuthenticated) {
      // Keep the sheet inside the fullscreen map dialog's focus boundary.
      setLoginContainer(
        menuRef.current?.closest<HTMLElement>('[role="dialog"]') ?? null,
      )
      setLoginOpen(true)
      return
    }

    if (action === 'block') {
      onBlock()
      return
    }
    if (reported) {
      showToast({ children: REVIEW_REPORT_DUPLICATE_MESSAGE })
      return
    }

    const from = getPathFromLocation(location)
    void navigate(from, {
      replace: true,
      state: {
        ...location.state,
        activeTab: 'review',
        restaurantId: Number(restaurantId),
        ...(location.pathname === ROUTES.map ? { restoreMapDetail: true } : {}),
      },
    })
    void navigate(getReviewReportPath(reviewId), {
      state: {
        fromReviewList: true,
        restaurantId: Number(restaurantId),
        sessionVersion: getAuthSessionVersion(),
      },
    })
  }

  return (
    <div
      className="relative ml-auto shrink-0"
      ref={menuRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation()
          closeMenu()
        }
      }}
    >
      <button
        aria-label={`${reviewerName} 리뷰 더보기`}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className="flex size-8 items-center justify-end rounded focus-visible:outline-2"
        onClick={() => setOpen(!open)}
        ref={triggerRef}
        type="button"
      >
        <MenuIcon className="text-warm-gray-300 size-[18px]" />
      </button>
      {open && (
        <div
          className={cn(
            'border-warm-gray-100 absolute right-0 z-10 w-[142px] rounded-[12px] border bg-white px-2',
            opensAbove ? 'bottom-full' : 'top-full',
          )}
          id={menuId}
          ref={popupRef}
        >
          <button
            className="typo-sub-header-2 text-primary-200 border-secondary-200 block h-10 w-full border-b focus-visible:outline-2"
            onClick={() => handleAction('block')}
            type="button"
          >
            차단하기
          </button>
          <button
            className="typo-sub-header-2 text-primary-400 block h-10 w-full focus-visible:outline-2"
            onClick={() => handleAction('report')}
            type="button"
          >
            신고하기
          </button>
        </div>
      )}
      <AuthGateBottomSheet
        portalContainer={loginContainer}
        onKakaoPress={loginFromReview}
        onOpenChange={setLoginOpen}
        open={loginOpen && !isAuthenticated}
      />
    </div>
  )
}
