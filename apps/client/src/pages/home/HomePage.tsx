import { createHomeSeoPage, PageSeo } from '@/shared/seo'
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

export const HomePage = () => {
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
  } = useHomePage()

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
            <HomeLogo />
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
      <AuthGateBottomSheet
        open={authGate.open}
        onKakaoPress={authGate.onKakaoPress}
        onOpenChange={authGate.onOpenChange}
      />
    </>
  )
}
