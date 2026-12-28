import type { ReviewPhotoTarget } from '@/features/restaurantDetail/types/restaurantPhoto'
import type { ReviewSortValue } from '@/features/restaurantDetail/constants/restaurantReview'

export const restaurantDetailQueryKeys = {
  all: ['restaurants'] as const,
  randomRecommendation: (excludeRestaurantId?: number) =>
    [
      ...restaurantDetailQueryKeys.all,
      'randomRecommendation',
      { excludeRestaurantId },
    ] as const,
  details: () => [...restaurantDetailQueryKeys.all, 'detail'] as const,
  detail: (restaurantId: number) =>
    [...restaurantDetailQueryKeys.details(), restaurantId] as const,
  main: (restaurantId: number) =>
    [...restaurantDetailQueryKeys.detail(restaurantId), 'main'] as const,
  summary: (restaurantId: number) =>
    [...restaurantDetailQueryKeys.detail(restaurantId), 'summary'] as const,
  storeInformation: (restaurantId: number) =>
    [
      ...restaurantDetailQueryKeys.detail(restaurantId),
      'storeInformation',
    ] as const,
  menuPrices: (restaurantId: number) =>
    [...restaurantDetailQueryKeys.detail(restaurantId), 'menus'] as const,
  menus: (restaurantId: number, size: number, excludeMenuId?: number) =>
    [
      ...restaurantDetailQueryKeys.detail(restaurantId),
      'menus',
      { excludeMenuId, size },
    ] as const,
  menu: (restaurantId: number, menuId: number) =>
    [
      ...restaurantDetailQueryKeys.detail(restaurantId),
      'menus',
      menuId,
    ] as const,
  reviewLists: (restaurantId: number, sessionVersion: number) =>
    [
      ...restaurantDetailQueryKeys.detail(restaurantId),
      'reviews',
      sessionVersion,
    ] as const,
  reviews: (
    restaurantId: number,
    size: number,
    sort: ReviewSortValue,
    sessionVersion: number,
  ) =>
    [
      ...restaurantDetailQueryKeys.reviewLists(restaurantId, sessionVersion),
      { size, sort },
    ] as const,
  reviewPhotos: (
    restaurantId: number,
    target: ReviewPhotoTarget | undefined,
    sessionVersion: number,
  ) =>
    [
      ...restaurantDetailQueryKeys.detail(restaurantId),
      'reviewPhotos',
      target,
      sessionVersion,
    ] as const,
}
