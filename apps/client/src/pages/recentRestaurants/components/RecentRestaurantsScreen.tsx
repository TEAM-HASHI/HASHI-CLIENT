import {
  BackIcon,
  ClockSmallIcon,
  MoneySmallIcon,
  LoadErrorIcon,
  SaveBlankIcon,
  SaveIcon,
  StarFillIcon,
} from '@hashi/hds-icons'
import { Button, Header, IconButton } from '@hashi/hds-ui'
import { useRef, useState } from 'react'

import { cn } from '@/shared/utils'

import { RestaurantImageList } from '@/features/restaurantList/components/RestaurantImageList'
import recentEmpty from '@/shared/assets/images/mypage/recent-empty.svg'
import { LoadingScreen } from '@/shared/components/loadingScreen'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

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

export type RecentRestaurantsState =
  | { status: 'loading' }
  | { status: 'error'; onRetry: () => void }
  | { status: 'success'; restaurants: RecentRestaurant[] }

export interface RecentRestaurantActions {
  onRestaurantClick: (restaurantId: number) => void
  onSave: (restaurantId: number) => void
  onDelete: (restaurantId: number) => void
  onDeleteAll: () => void
}

type RecentRestaurantsScreenProps = {
  state: RecentRestaurantsState
  onBack: () => void
  pending?: boolean
} & RecentRestaurantActions

export const RecentRestaurantsScreen = (
  props: RecentRestaurantsScreenProps,
) => {
  const { state, onBack, pending } = props
  const actions = props
  const [openId, setOpenId] = useState<number | null>(null)
  const gesture = useRef<{ pointerId: number; x: number; y: number } | null>(
    null,
  )
  const swiped = useRef(false)
  const hasRestaurants =
    state.status === 'success' && state.restaurants.length > 0

  return (
    <section className="flex min-h-dvh flex-col bg-white pt-[calc(var(--app-mobile-fixed-header-height)+var(--safe-area-top,0px))]">
      <PageFixedArea>
        <div className="app-mobile-fixed-top z-fixed bg-white pt-[var(--safe-area-top,0px)]">
          <Header
            title="최근 본 식당"
            className="[&_button:not([aria-label])]:text-cool-gray-500 [&_button:not([aria-label])]:px-2.5"
            rightAction={
              hasRestaurants
                ? {
                    type: 'text',
                    label: '전체 삭제',
                    disabled: pending,
                    onClick: () => {
                      if (pending) return
                      setOpenId(null)
                      actions.onDeleteAll()
                    },
                  }
                : undefined
            }
            leftAction={
              <IconButton aria-label="뒤로가기" size="xs" onClick={onBack}>
                <BackIcon className="size-6" />
              </IconButton>
            }
          />
        </div>
      </PageFixedArea>
      {state.status === 'loading' && (
        <LoadingScreen className="min-h-0 flex-1" />
      )}
      {state.status === 'error' && (
        <div
          className="flex flex-col items-center gap-3.75 px-5 pt-65 pb-5 text-center"
          role="alert"
        >
          <div className="flex flex-col items-center gap-2.5">
            <div className="flex h-11.5 items-center justify-center">
              <LoadErrorIcon
                aria-hidden="true"
                className="text-warm-gray-300 h-auto w-12"
              />
            </div>
            <p className="typo-caption-1 text-warm-gray-300 font-medium">
              정보를 불러오는 중 문제가 발생했어요.
            </p>
          </div>
          <Button
            variant="neutral"
            size="md"
            className="px-2.5"
            onClick={state.onRetry}
          >
            다시 시도하기
          </Button>
        </div>
      )}
      {state.status === 'success' &&
        (state.restaurants.length === 0 ? (
          <div className="flex flex-col items-center gap-6 px-5 pt-60 pb-5 text-center">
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
          <div className="overflow-hidden px-5 pt-4.5 pb-5">
            <p className="typo-body-6 text-cool-gray-600 py-1 leading-[1.36]">
              최신순
            </p>
            <ul>
              {state.restaurants.map((restaurant) => (
                <li
                  className="border-warm-gray-50 relative border-b last:border-b-0 first:[&>div]:pt-5"
                  key={restaurant.id}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setOpenId(null)
                      event.currentTarget
                        .querySelector<HTMLButtonElement>('button')
                        ?.focus()
                    }
                  }}
                >
                  <div
                    className={cn(
                      'relative bg-white py-4 transition-transform motion-reduce:transition-none',
                      openId === restaurant.id && 'translate-x-28',
                    )}
                    onPointerDownCapture={() => {
                      gesture.current = null
                      swiped.current = false
                    }}
                    onPointerDown={(event) => {
                      if (!event.isPrimary || event.button !== 0) return
                      gesture.current = {
                        pointerId: event.pointerId,
                        x: event.clientX,
                        y: event.clientY,
                      }
                    }}
                    onPointerMove={(event) => {
                      const start = gesture.current
                      if (!start || start.pointerId !== event.pointerId) return
                      const dx = event.clientX - start.x
                      const dy = event.clientY - start.y
                      if (Math.abs(dy) > Math.abs(dx)) {
                        if (Math.abs(dy) > 10) gesture.current = null
                        return
                      }
                      if (Math.abs(dx) > 10) {
                        event.currentTarget.setPointerCapture?.(event.pointerId)
                        swiped.current = true
                      }
                    }}
                    onPointerUp={(event) => {
                      const start = gesture.current
                      gesture.current = null
                      if (!start || start.pointerId !== event.pointerId) return
                      const dx = event.clientX - start.x
                      if (
                        Math.abs(dx) < 40 ||
                        Math.abs(dx) <= Math.abs(event.clientY - start.y)
                      )
                        return
                      swiped.current = true
                      setOpenId(dx > 0 ? restaurant.id : null)
                    }}
                    onPointerCancel={() => {
                      gesture.current = null
                    }}
                    onClickCapture={(event) => {
                      if (!swiped.current || event.detail === 0) return
                      event.preventDefault()
                      event.stopPropagation()
                      swiped.current = false
                    }}
                  >
                    <button
                      aria-label={`${restaurant.name} 상세 보기`}
                      className="flex w-full flex-col gap-2 text-left"
                      type="button"
                      onClick={() => actions?.onRestaurantClick(restaurant.id)}
                    >
                      <span className="text-primary-200 block touch-pan-y pr-10">
                        <span className="typo-sub-header-1 block truncate">
                          {restaurant.name}
                        </span>
                        <span className="mt-1 flex min-h-6 flex-wrap items-center gap-x-1">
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
                        <span className="typo-body-7 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1">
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
                      <span
                        className="-mr-5 block w-[calc(100%+20px)]"
                        onPointerDown={(event) => event.stopPropagation()}
                      >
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
                        disabled={pending}
                        size="sm"
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={() => actions?.onSave(restaurant.id)}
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
                  </div>
                  <button
                    aria-label={`${restaurant.name} 이력 삭제`}
                    className={cn(
                      'typo-body-3 bg-primary-400 text-primary-100 absolute inset-y-0 -left-5 w-28',
                      openId !== restaurant.id && 'sr-only',
                    )}
                    type="button"
                    disabled={pending}
                    onFocus={() => setOpenId(restaurant.id)}
                    onClick={() => {
                      setOpenId(null)
                      actions?.onDelete(restaurant.id)
                    }}
                  >
                    삭제
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
    </section>
  )
}
