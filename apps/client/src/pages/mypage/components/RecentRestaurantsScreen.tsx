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
  onDelete: (restaurantId: number) => void
  onDeleteAll: () => void
}

export const RecentRestaurantsScreen = ({
  state,
  onBack,
  onRestaurantClick,
  onSave,
  onDelete,
  onDeleteAll,
}: RecentRestaurantsScreenProps) => {
  const [openId, setOpenId] = useState<number | null>(null)
  const gesture = useRef<{ pointerId: number; x: number; y: number } | null>(
    null,
  )
  const swiped = useRef(false)

  return (
    <section className="flex min-h-dvh flex-col bg-white pt-[var(--safe-area-top,0px)]">
      <Header
        title="최근 본 식당"
        rightAction={
          state.status === 'success' && state.restaurants.length > 0
            ? {
                type: 'text',
                label: '전체 삭제',
                onClick: () => {
                  setOpenId(null)
                  onDeleteAll()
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
      {state.status === 'loading' && (
        <LoadingScreen className="min-h-0 flex-1" />
      )}
      {state.status === 'error' && (
        <div
          className="flex flex-1 flex-col items-center justify-center gap-4 px-5 pb-10 text-center"
          role="alert"
        >
          <LoadErrorIcon
            aria-hidden="true"
            className="text-warm-gray-300 h-auto w-12"
          />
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
                  className="border-warm-gray-50 relative border-b last:border-b-0"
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
                      onClick={() => onRestaurantClick(restaurant.id)}
                    >
                      <span className="text-primary-200 block touch-pan-y pr-12">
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
                        size="sm"
                        onPointerDown={(event) => event.stopPropagation()}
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
                  </div>
                  <button
                    aria-label={`${restaurant.name} 이력 삭제`}
                    className={cn(
                      'typo-body-3 bg-primary-400 text-primary-100 absolute inset-y-0 -left-5 w-28',
                      openId !== restaurant.id && 'sr-only',
                    )}
                    type="button"
                    onFocus={() => setOpenId(restaurant.id)}
                    onClick={() => {
                      setOpenId(null)
                      onDelete(restaurant.id)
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
