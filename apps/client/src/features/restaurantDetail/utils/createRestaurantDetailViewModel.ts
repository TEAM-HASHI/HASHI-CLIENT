import type { RestaurantMenuResponse } from '@/features/restaurantDetail/api/getRestaurantMenus'
import type { RestaurantMenuDetailResponse } from '@/features/restaurantDetail/api/getRestaurantMenu'
import type {
  RatingDistributionResponse,
  ReviewSummaryResponse,
} from '@/features/restaurantDetail/api/getRestaurantReviews'
import type { RestaurantStoreInformation } from '@/features/restaurantDetail/api/getRestaurantStoreInformation'
import type { RestaurantSummary } from '@/features/restaurantDetail/api/getRestaurantSummary'
import type {
  RestaurantDetail,
  RestaurantMenu,
  RestaurantMenuCurrency,
} from '@/features/restaurantDetail/types/restaurantDetail'
import type { components } from '@/shared/api/generated/openapi'

const DAY_LABEL_BY_API_DAY = {
  MONDAY: '월',
  TUESDAY: '화',
  WEDNESDAY: '수',
  THURSDAY: '목',
  FRIDAY: '금',
  SATURDAY: '토',
  SUNDAY: '일',
} as const

const API_DAY_BY_DATE_DAY = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const

type BusinessHoursViewModel = RestaurantDetail['businessHours'][number]
type OpenBusinessHours = RestaurantStoreInformation['businessHours'][number] & {
  closeTime: string
  openTime: string
}

const formatNumber = (value: number) => value.toLocaleString('ko-KR')

const formatWon = (value: number) => `${formatNumber(value)}원`

const formatDateLabel = (date: Date) => {
  const day = DAY_LABEL_BY_API_DAY[API_DAY_BY_DATE_DAY[date.getDay()]]

  return `${date.getMonth() + 1}/${date.getDate()} (${day})`
}

const normalizeDayOfWeek = (dayOfWeek: string | undefined) =>
  dayOfWeek?.trim().toUpperCase() as
    | keyof typeof DAY_LABEL_BY_API_DAY
    | undefined

const formatBusinessHours = (
  hours: RestaurantStoreInformation['businessHours'][number],
): BusinessHoursViewModel | null => {
  const dayOfWeek = normalizeDayOfWeek(hours.dayOfWeek)
  const dayLabel = dayOfWeek ? DAY_LABEL_BY_API_DAY[dayOfWeek] : undefined

  if (hours.closed || !hours.openTime || !hours.closeTime) {
    return dayLabel
      ? { day: dayLabel, hours: hours.closed ? '휴무' : '영업시간 정보 없음' }
      : null
  }

  const breakHours =
    hours.breakStart && hours.breakEnd
      ? ` · 브레이크 ${hours.breakStart} - ${hours.breakEnd}`
      : ''

  return dayLabel
    ? {
        day: dayLabel,
        hours: `${hours.openTime} - ${hours.closeTime}${breakHours}`,
      }
    : null
}

const hasOpenBusinessHours = (
  hours: RestaurantStoreInformation['businessHours'][number] | undefined,
): hours is OpenBusinessHours =>
  Boolean(hours && !hours.closed && hours.openTime && hours.closeTime)

const formatBusinessHoursSummary = (
  businessHours: RestaurantStoreInformation['businessHours'],
  now: Date,
) => {
  const todayApiDay = API_DAY_BY_DATE_DAY[now.getDay()]
  const todayHours = businessHours.find(
    (hours) => normalizeDayOfWeek(hours.dayOfWeek) === todayApiDay,
  )
  const dateLabel = formatDateLabel(now)

  if (!hasOpenBusinessHours(todayHours)) {
    return `${dateLabel} ${todayHours?.closed ? '휴무' : '영업시간 정보 없음'}`
  }

  return `${dateLabel} ${todayHours.openTime} ~ ${todayHours.closeTime}`
}

export const formatPriceRange = (
  priceRange: RestaurantStoreInformation['priceRange'],
) => {
  if (!priceRange?.currency || priceRange.minPrice === undefined) {
    return '가격 정보 없음'
  }

  const minPrice = formatNumber(priceRange.minPrice)
  const maxPrice =
    priceRange.maxPrice === undefined ? null : formatNumber(priceRange.maxPrice)

  return maxPrice
    ? `${priceRange.currency} ${minPrice} - ${maxPrice}`
    : `${priceRange.currency} ${minPrice}`
}

const formatReviewDate = (createdAt: string | undefined) => {
  if (!createdAt) {
    return ''
  }

  const date = new Date(createdAt)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}.${month}.${day}`
}

const createRatingDistribution = (
  ratingDistribution: RatingDistributionResponse | undefined,
): RestaurantDetail['ratingDistribution'] => ({
  five: ratingDistribution?.five ?? 0,
  four: ratingDistribution?.four ?? 0,
  three: ratingDistribution?.three ?? 0,
  two: ratingDistribution?.two ?? 0,
  one: ratingDistribution?.one ?? 0,
})

const getImageUrl = (
  image: components['schemas']['MediaImage'] | undefined,
  legacyUrl: string | undefined,
) =>
  image
    ? image.status === 'READY'
      ? image.defaultSource?.url
      : undefined
    : legacyUrl

export const createRestaurantMenusViewModel = (
  menus: (RestaurantMenuResponse | RestaurantMenuDetailResponse)[],
) =>
  menus.flatMap((menu) => {
    if (menu.menuId === undefined || !menu.name) {
      return []
    }

    const wonAmount = menu.wonEstimate?.amount

    return {
      id: String(menu.menuId),
      name: menu.name,
      description: menu.description ?? '',
      priceCurrency: menu.currency ?? 'JPY',
      price: menu.price === undefined ? '' : formatNumber(menu.price),
      wonPrice:
        menu.currency === 'JPY' &&
        typeof wonAmount === 'number' &&
        Number.isSafeInteger(wonAmount) &&
        wonAmount >= 0
          ? formatNumber(wonAmount)
          : undefined,
      isRepresentative: menu.main,
      imageUrl: getImageUrl(
        'detailImage' in menu
          ? menu.detailImage
          : 'listImage' in menu
            ? menu.listImage
            : undefined,
        menu.imageUrl,
      ),
    }
  })

export const createRestaurantMenuViewModel = (
  menu: RestaurantMenuDetailResponse | null,
) => createRestaurantMenusViewModel(menu ? [menu] : [])[0] ?? null

export const createRestaurantReviewViewModel = (
  review: ReviewSummaryResponse,
) => {
  const reviewerName = review.reviewerNickname ?? review.writerNickname
  if (review.reviewId === undefined || !reviewerName) return null

  return {
    id: String(review.reviewId),
    reviewerName,
    mine: review.mine,
    reported: review.reported,
    reviewerProfileImageUrl: getImageUrl(
      review.reviewerProfileImage,
      review.reviewerProfileImageUrl ?? review.profileImageUrl,
    ),
    rating: review.rating ?? 0,
    date: formatReviewDate(review.createdAt),
    content: review.content ?? '',
    images: review.previewImages?.length
      ? review.previewImages.map(
          ({ image, legacyUrl }) => getImageUrl(image, legacyUrl) ?? '',
        )
      : (review.previewImageUrls ?? []),
    previewImageIds: review.previewImages?.map(
      ({ reviewImageId }) => reviewImageId,
    ),
    keywords: review.keywords ?? [],
  }
}

interface CreateRestaurantDetailViewModelParams {
  summary: RestaurantSummary
  storeInformation: RestaurantStoreInformation
  menus: RestaurantMenuResponse[]
  reviews: ReviewSummaryResponse[]
  averageRating?: number
  reviewCount?: number
  ratingDistribution?: RatingDistributionResponse
  now?: Date
}

export const createRestaurantDetailViewModel = ({
  summary,
  storeInformation,
  menus,
  reviews,
  averageRating,
  reviewCount,
  ratingDistribution,
  now = new Date(),
}: CreateRestaurantDetailViewModelParams): RestaurantDetail => {
  const businessHours = storeInformation.businessHours.reduce<
    RestaurantDetail['businessHours']
  >((acc, hours) => {
    const formattedHours = formatBusinessHours(hours)

    if (formattedHours) {
      acc.push(formattedHours)
    }

    return acc
  }, [])

  return {
    id: String(summary.restaurantId),
    name: summary.name,
    localName: summary.localName ?? '',
    rating: averageRating ?? summary.rating ?? 0,
    reviewCount: reviewCount ?? summary.reviewCount ?? 0,
    saveCount: summary.saveCount,
    ratingDistribution: createRatingDistribution(ratingDistribution),
    summary: summary.summary ?? '',
    address: summary.address,
    businessHoursSummary: formatBusinessHoursSummary(
      storeInformation.businessHours,
      now,
    ),
    deposit: formatWon(summary.reservationFee),
    detailDescription: storeInformation.description ?? summary.summary ?? '',
    businessHours,
    priceRange: formatPriceRange(storeInformation.priceRange),
    heroImages:
      Array.isArray(summary.heroImages) && summary.heroImages.length
        ? [...summary.heroImages]
            .sort(
              (first, second) =>
                (first?.displayOrder ?? 0) - (second?.displayOrder ?? 0),
            )
            .map((hero) => getImageUrl(hero?.image, hero?.legacyUrl))
        : [...summary.imageUrls],
    menus: createRestaurantMenusViewModel(menus),
    reviews: reviews
      .map(createRestaurantReviewViewModel)
      .filter((review) => review !== null),
  }
}

export const getRestaurantMenuPrice = (
  menu: RestaurantMenu,
  currency: RestaurantMenuCurrency,
) =>
  currency === 'KRW' && menu.wonPrice !== undefined
    ? { currency: 'KRW', amount: menu.wonPrice }
    : { currency: menu.priceCurrency, amount: menu.price }
