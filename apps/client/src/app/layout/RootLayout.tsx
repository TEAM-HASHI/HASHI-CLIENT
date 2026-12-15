import { SeoProvider } from '@/shared/seo'
import { PrerenderSnapshotCleanup } from '@/app/providers/PrerenderSnapshotCleanup'
import { useEffect, useRef, useState } from 'react'
import type { FallbackProps } from 'react-error-boundary'
import {
  Outlet,
  useLocation,
  useNavigationType,
  useNavigate,
} from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { isProtectedBackRoute } from '@/app/router/protectedBackRoutes'
import { usePageScrollLayout } from '@/app/layout/usePageScrollLayout'
import { AppToastRegion } from '@/app/layout/AppToastRegion'
import { useNativeNavigation } from '@/app/layout/useNativeNavigation'
import { scrollPageTo } from '@/shared/utils/pageScroll'
import AsyncBoundary from '@/app/providers/AsyncBoundary'
import { AsyncErrorFallback } from '@/app/providers/AsyncErrorFallback'
import { AuthSessionRestoreGate } from '@/app/providers/AuthSessionRestoreGate'
import { trackPageView } from '@/shared/lib/analytics'
import { CollectionTargetQueryDialog } from '@/features/collection/components/CollectionTargetQueryDialog'
import {
  getCollectionSaveRestaurantId,
  getCollectionSaveState,
} from '@/features/collection/utils/collectionNavigation'
import { isValidCollectionId } from '@/features/collection/api/collectionReadContracts'
import { useCollectionSessionVersion } from '@/features/collection/hooks/useCollectionSessionVersion'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import { NativePushListener } from '@/features/notification/components/NativePushListener'
import { parseNativePushEvent } from '@hashi/mobile-webview-protocol/push'
import { PageFixedAreaProvider } from '@/shared/components/pageFixedArea/PageFixedArea'
import {
  getNativeNavigation,
  goBackOr,
  useNativeBack,
} from '@/shared/navigation/nativeNavigation'

const RouteErrorFallback = (props: FallbackProps) => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useNativeBack(
    () => goBackOr(navigate, ROUTES.home),
    isProtectedBackRoute(pathname),
  )
  return <AsyncErrorFallback {...props} />
}

const RestaurantCollectionSave = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStatus()
  useCollectionSessionVersion()
  const id = Number(getCollectionSaveRestaurantId(location.state))
  // 지도·컬렉션 화면은 자체 저장창을 소유한다. 상세·메뉴의 저장 진입만 조립한다.
  const open =
    isAuthenticated &&
    isValidCollectionId(id) &&
    location.pathname !== ROUTES.map &&
    !location.pathname.startsWith(ROUTES.saved)
  const close = () => {
    void navigate(
      { pathname: location.pathname, search: location.search },
      { replace: true, state: getCollectionSaveState(location.state, null) },
    )
    return 'navigating' as const
  }
  if (!open) return null
  return (
    <CollectionTargetQueryDialog
      mode="save"
      restaurantId={id}
      onClose={close}
    />
  )
}

export const RootLayout = () => {
  useNativeNavigation()
  const frameRef = usePageScrollLayout()
  const [fixedArea, setFixedArea] = useState<HTMLDivElement | null>(null)
  const { hash = '', pathname, search = '', state } = useLocation()
  const navigationType = useNavigationType()
  const pagePath = `${pathname}${search}${hash}`
  const routeResetKey = `${pathname}${search}`
  const push = parseNativePushEvent(
    (state as { nativePush?: unknown } | null)?.nativePush,
  )
  const pushResetKey = push?.kind === 'opened' ? push.deliveryId : null
  const previousPathnameRef = useRef<string | null>(null)

  useEffect(() => {
    const hasPathnameChanged = previousPathnameRef.current !== pathname
    previousPathnameRef.current = pathname
    const shouldPreserveListScroll =
      navigationType === 'POP' &&
      (pathname === ROUTES.magazines ||
        pathname === ROUTES.search ||
        pathname === ROUTES.notifications ||
        (pathname === ROUTES.home && !!getNativeNavigation()))

    if (!hasPathnameChanged || shouldPreserveListScroll) {
      return
    }

    scrollPageTo({ top: 0, left: 0, behavior: 'auto' })
  }, [navigationType, pathname])

  useEffect(() => {
    trackPageView(pagePath)
  }, [pagePath])

  return (
    <SeoProvider>
      <PageFixedAreaProvider container={fixedArea}>
        <div ref={frameRef}>
          <main
            data-page-scroll
            aria-label="페이지 콘텐츠"
            tabIndex={0}
            className="app-page-scroll bg-white"
          >
            <div className="app-page-scroll-content">
              <AsyncBoundary
                FallbackComponent={RouteErrorFallback}
                resetKeys={[routeResetKey]}
              >
                <AuthSessionRestoreGate pathname={pathname}>
                  <PrerenderSnapshotCleanup />
                  <NativePushListener />
                  <AsyncBoundary
                    FallbackComponent={RouteErrorFallback}
                    resetKeys={[routeResetKey, pushResetKey]}
                  >
                    <Outlet />
                    <RestaurantCollectionSave key={pagePath} />
                  </AsyncBoundary>
                </AuthSessionRestoreGate>
              </AsyncBoundary>
            </div>
          </main>
          <div ref={setFixedArea} data-page-fixed-root />
        </div>
        <AppToastRegion compact={pathname === ROUTES.map} />
      </PageFixedAreaProvider>
    </SeoProvider>
  )
}
