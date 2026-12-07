import { createHomeSeoPage, PageSeo } from '@/shared/seo'

import { NotificationBellIcon } from '@hashi/hds-icons'
import { Link } from 'react-router-dom'

import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ROUTES } from '@/app/router/path'
import { AuthGateBottomSheet } from '@/features/auth/components/authGateBottomSheet'
import { AnywhereReservationCta } from '@/pages/home/components/AnywhereReservationCta'
import { HomeCurationSection } from '@/pages/home/components/HomeCurationSection'
import { HomeLogo } from '@/pages/home/components/HomeLogo'
import { HomeQuickMenuSection } from '@/pages/home/components/HomeQuickMenuSection'
import { HomeSearchEntry } from '@/pages/home/components/HomeSearchEntry'
import { HotSnsRestaurantSection } from '@/pages/home/components/HotSnsRestaurantSection'
import { useHomePage } from '@/pages/home/hooks/useHomePage'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

const NotificationConsentPreview = import.meta.env.DEV
  ? lazy(
      () =>
        import('@/pages/home/components/notificationConsent/NotificationConsentPreview'),
    )
  : null

export const HomePage = () => {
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
  } = useHomePage({ suppressAuthGate: consentPreviewScenario !== null })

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
      <div className="px-5 pt-[100px] pb-8">
        <h1 className="sr-only">Hashi 홈</h1>
        <PageFixedArea>
          <header
            aria-label="홈 상단 영역"
            className="app-mobile-fixed-top z-fixed bg-white px-5 pt-[18px] pb-5"
          >
            <div className="relative h-5.75">
              <HomeLogo />
              <Link
                aria-label="알림 보기"
                className="absolute -top-2.5 -right-1.5 flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
                to={ROUTES.notifications}
              >
                <NotificationBellIcon
                  aria-hidden="true"
                  className="text-cool-gray-900 size-6"
                />
              </Link>
            </div>
            <HomeSearchEntry to={searchPath} />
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
    </>
  )
}
