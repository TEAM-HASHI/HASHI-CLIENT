import { useNotificationUnreadQuery } from '@/features/notification/queries/useNotificationUnreadQuery'
import { createHomeSeoPage, PageSeo } from '@/shared/seo'

import { BellIcon, NotificationBellIcon } from '@hashi/hds-icons'
import { HOME_HEADER_PASSTHROUGH_USER_AGENT } from '@hashi/mobile-webview-protocol/chrome'
import { lazy, Suspense } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { AuthGateBottomSheet } from '@/features/auth/components/authGateBottomSheet'
import { AnywhereReservationCta } from '@/pages/home/components/AnywhereReservationCta'
import { HomeCurationSection } from '@/pages/home/components/HomeCurationSection'
import { HomeLogo } from '@/pages/home/components/HomeLogo'
import { HomeQuickMenuSection } from '@/pages/home/components/HomeQuickMenuSection'
import { HomeSearchEntry } from '@/pages/home/components/HomeSearchEntry'
import { HotSnsRestaurantSection } from '@/pages/home/components/HotSnsRestaurantSection'
import { useHomePage } from '@/pages/home/hooks/useHomePage'
import { useHomeScrollRestoration } from '@/pages/home/hooks/useHomeScrollRestoration'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { useNativeChromeSlot } from '@/shared/navigation/useNativeChromeSlot'
import { useFirstNotificationConsent } from '@/features/notificationPreferences/hooks/useFirstNotificationConsent'
import { NotificationConsentFlow } from '@/features/notificationPreferences/components/NotificationConsentFlow'

const NotificationConsentPreview = import.meta.env.DEV
  ? lazy(
      () =>
        import('@/pages/home/components/notificationConsent/NotificationConsentPreview'),
    )
  : null
const homeHeader = { kind: 'home' } as const

export const HomePage = () => {
  const { hasUnread } = useNotificationUnreadQuery()
  const [params] = useSearchParams()
  const requestedConsentPreview = import.meta.env.DEV
    ? params.get('previewNotificationConsent')
    : null
  const consentPreviewScenario =
    requestedConsentPreview === 'granted' ||
    requestedConsentPreview === 'denied' ||
    requestedConsentPreview === 'dismissed'
      ? requestedConsentPreview
      : null
  const firstConsent = useFirstNotificationConsent(
    consentPreviewScenario === null,
  )
  const {
    authGate,
    getRestaurantDetailPath,
    handleAnywhereReservationPress,
    homeBanners,
    homeBannersState,
    hotSnsRestaurants,
    hotSnsRestaurantsQuery,
    quickLinks,
    searchPath,
  } = useHomePage({
    suppressAuthGate: consentPreviewScenario !== null || firstConsent.blocking,
  })
  const isLoading =
    homeBannersState.isLoading || hotSnsRestaurantsQuery.isLoading
  useHomeScrollRestoration(isLoading)
  const navigate = useNavigate()
  const { ref: headerRef, replaced } = useNativeChromeSlot<HTMLElement>(
    navigator.userAgent.split(' ').includes(HOME_HEADER_PASSTHROUGH_USER_AGENT)
      ? homeHeader
      : null,
    (action) => {
      if (action === 'search') void navigate(searchPath)
    },
  )
  const nativeReplacementStyle = replaced
    ? ({ visibility: 'hidden' } as const)
    : undefined

  return (
    <>
      {hotSnsRestaurantsQuery.isSuccess &&
      !homeBannersState.isLoading &&
      !homeBannersState.isError ? (
        <PageSeo
          page={createHomeSeoPage({
            magazines: homeBanners.map((banner) => ({
              id: banner.id,
              title: banner.imageAlt,
              image: banner.imageUrl,
            })),
            restaurants: hotSnsRestaurants.map((restaurant) => ({
              id: restaurant.restaurantId,
              name: restaurant.name,
              description: restaurant.summary,
              images: restaurant.imageUrl ? [restaurant.imageUrl] : [],
              address: '',
              cuisine: '',
              menus: [],
              rating: 0,
              reviewCount: 0,
            })),
          })}
        />
      ) : null}
      <div
        className="px-5 pt-[100px] pb-8"
        data-back-preview-loading={isLoading ? '' : undefined}
      >
        <h1 className="sr-only">Hashi 홈</h1>
        <PageFixedArea>
          <header
            ref={headerRef}
            aria-label="홈 상단 영역"
            className="app-mobile-fixed-top z-fixed bg-white px-5 pt-[18px] pb-5"
          >
            <div className="relative h-5.75">
              <div style={nativeReplacementStyle}>
                <HomeLogo />
              </div>
              <Link
                aria-label={
                  hasUnread ? '알림 보기 (읽지 않은 소식 있음)' : '알림 보기'
                }
                className="absolute -top-2.5 -right-1.5 flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
                to={ROUTES.notifications}
              >
                {hasUnread ? (
                  <NotificationBellIcon
                    role="img"
                    aria-label="읽지 않은 소식 알림"
                    className="text-cool-gray-900 size-6"
                  />
                ) : (
                  <BellIcon
                    aria-hidden="true"
                    className="text-cool-gray-900 size-6"
                  />
                )}
              </Link>
            </div>
            <div style={nativeReplacementStyle}>
              <HomeSearchEntry to={searchPath} />
            </div>
          </header>
        </PageFixedArea>
        <HomeCurationSection
          banners={homeBanners}
          isError={homeBannersState.isError}
          isLoading={homeBannersState.isLoading}
          onRetry={() => {
            void homeBannersState.onRetry()
          }}
        />
        <HomeQuickMenuSection quickLinks={quickLinks} />
        <AnywhereReservationCta
          onReservationPress={handleAnywhereReservationPress}
        />
        <HotSnsRestaurantSection
          getRestaurantDetailPath={getRestaurantDetailPath}
          isLoading={hotSnsRestaurantsQuery.isLoading}
          listPath={ROUTES.hotSnsRestaurants}
          restaurants={hotSnsRestaurants}
        />
      </div>
      {NotificationConsentPreview && consentPreviewScenario ? (
        <Suspense fallback={null}>
          <NotificationConsentPreview
            key={consentPreviewScenario}
            permissionResult={consentPreviewScenario}
          />
        </Suspense>
      ) : null}
      <AuthGateBottomSheet
        open={authGate.open}
        onKakaoPress={authGate.onKakaoPress}
        onOpenChange={authGate.onOpenChange}
      />
      <NotificationConsentFlow flow={firstConsent} />
    </>
  )
}
