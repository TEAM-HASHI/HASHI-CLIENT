import { BellIcon } from '@hashi/hds-icons'
import { IconButton } from '@hashi/hds-ui'

import { lazy, Suspense, useState } from 'react'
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
import { ComingSoonDialog } from '@/shared/components/comingSoonDialog'

const NotificationConsentPreview = import.meta.env.DEV
  ? lazy(
      () =>
        import('@/pages/home/components/notificationConsent/NotificationConsentPreview'),
    )
  : null

export const HomePage = () => {
  const [isNotificationGuideOpen, setIsNotificationGuideOpen] = useState(false)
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
      <div className="px-5 pt-[100px] pb-8">
        <h1 className="sr-only">Hashi 홈</h1>
        <PageFixedArea>
          <header
            aria-label="홈 상단 영역"
            className="app-mobile-fixed-top z-fixed bg-white px-5 pt-[18px] pb-5"
          >
            <div className="relative h-[23px]">
              <HomeLogo />
              <IconButton
                aria-label="소식 알림"
                className="absolute -top-2.5 -right-1.5 size-11"
                onClick={() => setIsNotificationGuideOpen(true)}
              >
                <BellIcon
                  aria-hidden="true"
                  className="text-cool-gray-900 size-6"
                />
              </IconButton>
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
      <ComingSoonDialog
        open={isNotificationGuideOpen}
        onOpenChange={setIsNotificationGuideOpen}
      />
    </>
  )
}
