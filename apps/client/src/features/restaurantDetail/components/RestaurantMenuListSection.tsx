import { Badge, Button } from '@hashi/hds-ui'
import { useState, type Ref } from 'react'

import { RestaurantMenuCurrencyControl } from '@/features/restaurantDetail/components/RestaurantMenuCurrencyControl'
import { RestaurantImage } from '@/features/restaurantDetail/components/RestaurantImage'
import { getRestaurantMenuPrice } from '@/features/restaurantDetail/utils/createRestaurantDetailViewModel'
import type {
  RestaurantMenu,
  RestaurantMenuCurrency,
} from '@/features/restaurantDetail/types/restaurantDetail'
import { ListEmptyState } from '@/shared/components/listEmptyState'

interface RestaurantMenuListSectionProps {
  menus: RestaurantMenu[]
  currency?: RestaurantMenuCurrency
  showCurrencyControl?: boolean
  emptyDescription?: string
  hasMoreMenus?: boolean
  isMenuListError?: boolean
  isLoading?: boolean
  isNextPageError?: boolean
  loadMoreRef?: Ref<HTMLDivElement>
  onPressMenuItem: (menuId: string) => void
  onRetryMenuList?: () => void
}

export const RestaurantMenuListSection = ({
  menus,
  currency,
  showCurrencyControl = true,
  emptyDescription = '메뉴 리스트를 준비중이에요.',
  hasMoreMenus = false,
  isMenuListError = false,
  isLoading = false,
  isNextPageError = false,
  loadMoreRef,
  onPressMenuItem,
  onRetryMenuList,
}: RestaurantMenuListSectionProps) => {
  const [selectedCurrency, setSelectedCurrency] =
    useState<RestaurantMenuCurrency>('JPY')
  const canDisplayWon = menus.some((menu) => menu.wonPrice !== undefined)
  const displayCurrency = currency ?? (canDisplayWon ? selectedCurrency : 'JPY')

  if (isLoading)
    return (
      <section aria-label="메뉴 목록 로딩 중" role="status" className="px-5">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="border-warm-gray-50 flex h-35 items-center border-b pt-4 pb-3 last:border-b-0"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-2 pr-5">
              <div className="bg-secondary-200 h-5 w-3/5 animate-pulse rounded motion-reduce:animate-none" />
              <div className="bg-secondary-200 h-4 w-full animate-pulse rounded motion-reduce:animate-none" />
              <div className="bg-secondary-200 h-4 w-4/5 animate-pulse rounded motion-reduce:animate-none" />
              <div className="bg-secondary-200 mt-1 h-5 w-2/5 animate-pulse rounded motion-reduce:animate-none" />
            </div>
            <div className="bg-secondary-200 size-25 shrink-0 animate-pulse rounded-[5px] motion-reduce:animate-none" />
          </div>
        ))}
      </section>
    )
  if (isMenuListError) {
    return (
      <section
        aria-label="메뉴 목록"
        className="flex min-h-60 flex-col items-center justify-center gap-4 px-5 text-center"
      >
        <p className="typo-body-4 text-primary-200">
          메뉴 정보를 불러오지 못했어요.
        </p>
        {onRetryMenuList ? (
          <Button
            className="bg-cool-gray-600 typo-body-5 h-10 w-full max-w-[240px]"
            onClick={onRetryMenuList}
            size="sm"
            variant="primary"
          >
            메뉴 다시 불러오기
          </Button>
        ) : null}
      </section>
    )
  }

  if (menus.length === 0) {
    return (
      <section aria-label="메뉴 목록" className="px-5">
        <ListEmptyState
          className="min-h-[var(--restaurant-menu-empty-height,220px)]"
          description={emptyDescription}
        />
      </section>
    )
  }

  return (
    <section aria-label="메뉴 목록" className="px-5">
      {showCurrencyControl && (
        <div className="mt-3 -mr-3 flex justify-end">
          <RestaurantMenuCurrencyControl
            currency={displayCurrency}
            onCurrencyChange={setSelectedCurrency}
            canDisplayWon={canDisplayWon}
          />
        </div>
      )}
      {menus.map((menu) => {
        const price = getRestaurantMenuPrice(menu, displayCurrency)
        return (
          <button
            className="border-warm-gray-50 flex h-35 w-full items-center border-b pt-4 pb-3 text-left last:border-b-0"
            key={menu.id}
            onClick={() => onPressMenuItem(menu.id)}
            type="button"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-1.5 pr-5">
              {menu.isRepresentative ? (
                <Badge
                  className="typo-caption-5 border-primary-400 text-primary-400 h-auto w-fit rounded-full px-1 py-0.5 leading-[1.38]"
                  label="대표"
                />
              ) : null}
              <span className="typo-sub-header-2 text-primary-200 truncate">
                {menu.name}
              </span>
              <span className="typo-body-7 text-cool-gray-600 line-clamp-2 break-keep">
                {menu.description}
              </span>
              <span className="typo-body-3 text-primary-200 flex gap-0.5">
                <span className="font-medium">{price.currency}</span>
                <span className="font-semibold">{price.amount}</span>
              </span>
            </span>
            <RestaurantImage
              className="size-25 shrink-0 rounded-[5px] object-cover"
              markSize="sm"
              src={menu.imageUrl}
            />
          </button>
        )
      })}
      {isNextPageError ? (
        <div className="flex flex-col items-center gap-3 py-5">
          <p role="alert">메뉴를 더 불러오지 못했어요.</p>
          <Button size="sm" onClick={onRetryMenuList}>
            메뉴 다시 불러오기
          </Button>
        </div>
      ) : hasMoreMenus && loadMoreRef ? (
        <div
          ref={loadMoreRef}
          aria-hidden="true"
          className="h-1"
          data-testid="restaurant-menu-load-more"
        />
      ) : null}
    </section>
  )
}
