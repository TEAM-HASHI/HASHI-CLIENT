import { createMagazineListSeoPage, PageSeo } from '@/shared/seo'
import { BackIcon } from '@hashi/hds-icons'
import { Header, IconButton } from '@hashi/hds-ui'

import { useMagazinesPage } from '@/pages/magazines/hooks/useMagazinesPage'
import { MagazineHeroBannerSection } from '@/pages/magazines/sections/MagazineHeroBannerSection'
import { RecommendedMagazineSection } from '@/pages/magazines/sections/RecommendedMagazineSection'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

export const MagazinesPage = () => {
  const {
    handleBackClick,
    seoMagazines,
    hasNextMagazinePage,
    heroBanners,
    isFetchingNextMagazinePage,
    isHeroBannerLoading,
    isRecommendedMagazineError,
    isRecommendedMagazineLoading,
    isRestoring,
    isNextMagazinePageError,
    loadMoreRef,
    refetchRecommendedMagazines,
    recommendedMagazines,
    retryNextMagazinePage,
  } = useMagazinesPage()

  return (
    <div className="min-h-dvh bg-white">
      {seoMagazines ? (
        <PageSeo
          page={createMagazineListSeoPage({ magazines: seoMagazines })}
        />
      ) : null}
      <PageFixedArea>
        <Header
          className="app-mobile-fixed-top fixed z-20 bg-white"
          leftAction={
            <IconButton
              aria-label="홈으로 돌아가기"
              onClick={handleBackClick}
              size="xs"
            >
              <BackIcon className="size-6" />
            </IconButton>
          }
          title="매거진"
        />
      </PageFixedArea>

      <main
        className="app-mobile-fixed-header-content"
        data-back-preview-loading={
          isHeroBannerLoading ||
          isRecommendedMagazineLoading ||
          (isRestoring && !isRecommendedMagazineError)
            ? ''
            : undefined
        }
      >
        <MagazineHeroBannerSection
          banners={heroBanners}
          isLoading={isHeroBannerLoading}
        />
        <RecommendedMagazineSection
          hasNextPage={hasNextMagazinePage}
          isError={isRecommendedMagazineError}
          isFetchingNextPage={isFetchingNextMagazinePage}
          isLoading={isRecommendedMagazineLoading}
          isNextPageError={isNextMagazinePageError}
          loadMoreRef={loadMoreRef}
          magazines={recommendedMagazines}
          onRetry={() => {
            void refetchRecommendedMagazines()
          }}
          onRetryNextPage={() => {
            void retryNextMagazinePage()
          }}
        />
      </main>
    </div>
  )
}
