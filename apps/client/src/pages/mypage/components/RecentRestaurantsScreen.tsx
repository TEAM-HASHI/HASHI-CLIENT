import {
  BackIcon,
  ClockSmallIcon,
  MoneySmallIcon,
  SaveBlankIcon,
  SaveIcon,
  StarFillIcon,
} from '@hashi/hds-icons'
import { Button, Header, IconButton } from '@hashi/hds-ui'

import { RestaurantImageList } from '@/features/restaurantList/components/RestaurantImageList'
import recentEmpty from '@/shared/assets/images/mypage/recent-empty.svg'
import errorMark from '@/shared/assets/images/map/error-mark.svg'
import { LoadingScreen } from '@/shared/components/loadingScreen'

export interface RecentRestaurant {
  id: number
  name: string
  rating: number
  region: string
  category: string
  hours: string
  price: string
  images: string[]
  saved: boolean
  saveCount?: number
}

type RecentRestaurantsState =
  | { status: 'loading' }
  | { status: 'error'; onRetry: () => void }
  | { status: 'success'; restaurants: RecentRestaurant[] }

interface RecentRestaurantsScreenProps {
  state: RecentRestaurantsState
  onBack: () => void
  onRestaurantClick: (restaurantId: number) => void
  onSave: (restaurantId: number) => void
}

export const RecentRestaurantsScreen = ({
  state,
  onBack,
  onRestaurantClick,
  onSave,
}: RecentRestaurantsScreenProps) => (
  <section className="flex min-h-dvh flex-col bg-white pt-[var(--safe-area-top,0px)]">
    <Header
      title="최근 본 식당"
      leftAction={
        <IconButton aria-label="뒤로가기" size="xs" onClick={onBack}>
          <BackIcon className="size-6" />
        </IconButton>
      }
    />
    {state.status === 'loading' && <LoadingScreen className="min-h-0 flex-1" />}
    {state.status === 'error' && (
      <div
        className="flex flex-1 flex-col items-center justify-center gap-4 px-5 pb-10 text-center"
        role="alert"
      >
        <img alt="" src={errorMark} />
        <p className="typo-caption-3 text-warm-gray-300">
          정보를 불러오는 중 문제가 발생했어요.
        </p>
        <Button variant="neutral" size="md" onClick={state.onRetry}>
          다시 시도하기
        </Button>
      </div>
    )}
    {state.status === 'success' &&
      (state.restaurants.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5 pb-20 text-center">
          <img alt="" src={recentEmpty} />
          <div>
            <h1 className="typo-sub-header-1 text-cool-gray-900">
              아직 둘러본 맛집이 없어요
            </h1>
            <p className="typo-body-8 text-cool-gray-500 mt-2">
              마음에 드는 일본 맛집을 찾아보세요
            </p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden px-5 pb-5">
          <p className="typo-body-7 text-cool-gray-500 pt-6 pb-3">최신순</p>
          <ul>
            {state.restaurants.map((restaurant) => (
              <li
                className="border-warm-gray-50 relative border-b py-4 last:border-b-0"
                key={restaurant.id}
              >
                <button
                  aria-label={`${restaurant.name} 상세 보기`}
                  className="flex w-full flex-col gap-2 text-left"
                  type="button"
                  onClick={() => onRestaurantClick(restaurant.id)}
                >
                  <span className="text-primary-200 block pr-12">
                    <span className="typo-sub-header-2 block truncate">
                      {restaurant.name}
                    </span>
                    <span className="mt-0.5 flex min-h-6 flex-wrap items-center gap-x-1">
                      <span className="typo-body-3 flex items-center">
                        <StarFillIcon
                          aria-hidden="true"
                          className="text-primary-400 size-4.5"
                        />
                        {restaurant.rating.toFixed(1)}
                      </span>
                      <span className="typo-body-7">
                        {restaurant.region} · {restaurant.category}
                      </span>
                    </span>
                    <span className="typo-body-7 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="flex items-center gap-1">
                        <ClockSmallIcon
                          aria-hidden="true"
                          className="size-4 shrink-0"
                        />
                        {restaurant.hours}
                      </span>
                      <span className="flex items-center gap-1">
                        <MoneySmallIcon
                          aria-hidden="true"
                          className="size-4 shrink-0"
                        />
                        {restaurant.price}
                      </span>
                    </span>
                  </span>
                  <span className="-mr-5 block w-[calc(100%+20px)]">
                    <RestaurantImageList
                      images={restaurant.images}
                      restaurantName={restaurant.name}
                    />
                  </span>
                </button>
                <div className="absolute top-4 right-0 flex flex-col items-center">
                  <IconButton
                    aria-label={`${restaurant.name} 저장`}
                    aria-pressed={restaurant.saved}
                    size="sm"
                    onClick={() => onSave(restaurant.id)}
                  >
                    {restaurant.saved ? (
                      <SaveIcon className="text-primary-200 size-9" />
                    ) : (
                      <SaveBlankIcon className="text-warm-gray-100 size-9" />
                    )}
                  </IconButton>
                  {restaurant.saveCount !== undefined && (
                    <span
                      className="typo-caption-3 text-primary-200"
                      aria-label={`저장 수 ${restaurant.saveCount}`}
                    >
                      {restaurant.saveCount.toLocaleString('en-US')}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
  </section>
)
