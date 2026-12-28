import { beforeEach, describe, expect, it, vi } from 'vitest'

import { request } from '@/shared/api/request'

import { getRestaurantMenus } from '@/features/restaurantDetail/api/getRestaurantMenus'
import { getRestaurantMenu } from '@/features/restaurantDetail/api/getRestaurantMenu'
import { getRandomRestaurantRecommendation } from '@/features/restaurantDetail/api/getRandomRestaurantRecommendation'
import { getRestaurantReviews } from '@/features/restaurantDetail/api/getRestaurantReviews'
import { getRestaurantSummary } from '@/features/restaurantDetail/api/getRestaurantSummary'
import { getReviewPhotos } from '@/features/restaurantDetail/api/getReviewPhotos'

vi.mock('@/shared/api/request', () => ({
  request: vi.fn(),
}))

const mockedRequest = vi.mocked(request)

describe('restaurant detail API', () => {
  beforeEach(() => {
    mockedRequest.mockReset()
  })

  it.each([
    null,
    { content: [], hasNext: true },
    { content: [], hasNext: true, nextCursor: 5 },
  ])(
    'rejects invalid list pagination instead of showing empty data or looping: %j',
    async (response) => {
      mockedRequest.mockResolvedValue(response)
      await expect(
        getRestaurantMenus({ restaurantId: 10, cursor: 5, size: 10 }),
      ).rejects.toThrow()
      await expect(
        getRestaurantReviews({
          restaurantId: 10,
          cursor: 5,
          size: 5,
          sort: 'latest',
        }),
      ).rejects.toThrow()
    },
  )

  it('gets restaurant summary', async () => {
    mockedRequest.mockResolvedValue({
      restaurantId: 10,
      name: '하시 스시',
      address: '도쿄도 주오구 긴자 1-1',
      imageUrls: [],
      reservationFee: 4_000,
    })

    await getRestaurantSummary(10)

    expect(mockedRequest).toHaveBeenCalledWith('/api/v1/restaurants/10/summary')
  })

  it('gets random restaurant recommendation without exclude restaurant id', async () => {
    mockedRequest.mockResolvedValue({
      restaurantId: 10,
      name: '하시 스시',
      address: '도쿄도 주오구 긴자 1-1',
      imageUrls: [],
      reservationFee: 4_000,
    })

    await getRandomRestaurantRecommendation()

    expect(mockedRequest).toHaveBeenCalledWith(
      '/api/v1/restaurants/recommendations/random',
    )
  })

  it('gets random restaurant recommendation with exclude restaurant id', async () => {
    mockedRequest.mockResolvedValue({
      restaurantId: 11,
      name: '하시 라멘',
      address: '도쿄도 주오구 긴자 1-2',
      imageUrls: [],
      reservationFee: 4_000,
    })

    await getRandomRestaurantRecommendation({ excludeRestaurantId: 10 })

    expect(mockedRequest).toHaveBeenCalledWith(
      '/api/v1/restaurants/recommendations/random?excludeRestaurantId=10',
    )
  })

  it('gets restaurant menus with cursor pagination params', async () => {
    mockedRequest.mockResolvedValue({
      content: [],
      nextCursor: 20,
      hasNext: true,
    })

    await expect(
      getRestaurantMenus({ restaurantId: 10, cursor: 5, size: 10 }),
    ).resolves.toEqual({
      menus: [],
      nextCursor: 20,
      hasNext: true,
    })
    expect(mockedRequest).toHaveBeenCalledWith(
      '/api/v1/restaurants/10/menus?size=10&cursor=5',
    )
  })

  it('gets restaurant menus excluding selected menu', async () => {
    mockedRequest.mockResolvedValue({
      content: [],
      nextCursor: undefined,
      hasNext: false,
    })

    await getRestaurantMenus({
      restaurantId: 10,
      excludeMenuId: 100,
      size: 10,
    })

    expect(mockedRequest).toHaveBeenCalledWith(
      '/api/v1/restaurants/10/menus?size=10&excludeMenuId=100',
    )
  })

  it('gets restaurant menu detail', async () => {
    mockedRequest.mockResolvedValue({
      menuId: 100,
      name: '시오라멘',
      currency: 'JPY',
      price: 1_000,
    })

    await expect(
      getRestaurantMenu({ restaurantId: 10, menuId: 100 }),
    ).resolves.toEqual({
      menuId: 100,
      name: '시오라멘',
      currency: 'JPY',
      price: 1_000,
    })
    expect(mockedRequest).toHaveBeenCalledWith(
      '/api/v1/restaurants/10/menus/100',
    )
  })

  it('uses viewer-specific authentication for review photo details', async () => {
    const signal = new AbortController().signal
    const response = {
      restaurantId: 10,
      reviewId: 20,
      reviewerNickname: 'Reviewer',
      selectedIndex: 0,
      photos: [{ reviewImageId: 30, imageUrl: '/review.jpg' }],
    }
    mockedRequest.mockResolvedValue(response)

    await expect(
      getReviewPhotos({
        restaurantId: 10,
        reviewId: 20,
        reviewImageId: 30,
        signal,
      }),
    ).resolves.toEqual(response)
    expect(mockedRequest).toHaveBeenCalledWith(
      '/api/v1/restaurants/10/reviews/20/photos',
      {
        searchParams: { selectedReviewImageId: 30 },
        signal,
        refreshExpiringToken: true,
        cache: 'no-store',
      },
    )
  })

  it('gets restaurant reviews with sort and cursor pagination params', async () => {
    mockedRequest.mockResolvedValue({
      averageRating: 4.5,
      reviewCount: 12,
      ratingDistribution: {
        five: 7,
        four: 3,
        three: 1,
        two: 1,
        one: 0,
      },
      content: [],
      nextCursor: 30,
      hasNext: true,
    })

    await expect(
      getRestaurantReviews({
        restaurantId: 10,
        cursor: 5,
        size: 10,
        sort: 'rating-high',
      }),
    ).resolves.toEqual({
      restaurantId: undefined,
      averageRating: 4.5,
      reviewCount: 12,
      ratingDistribution: {
        five: 7,
        four: 3,
        three: 1,
        two: 1,
        one: 0,
      },
      reviews: [],
      nextCursor: 30,
      hasNext: true,
    })
    expect(mockedRequest).toHaveBeenCalledWith(
      '/api/v1/restaurants/10/reviews?size=10&sort=rating-high&cursor=5',
      { refreshExpiringToken: true, cache: 'no-store', signal: undefined },
    )
  })
})
