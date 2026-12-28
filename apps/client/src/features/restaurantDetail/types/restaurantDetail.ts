export type RestaurantDetailTab = 'info' | 'menu' | 'photo' | 'review'

export type RestaurantDetailVariant = 'today' | 'detail'

export type RestaurantMenuCurrency = 'JPY' | 'KRW'

export interface RestaurantMenu {
  id: string
  name: string
  description: string
  priceCurrency: string
  price: string
  wonPrice?: string
  isRepresentative?: boolean
  imageUrl?: string
}

export interface RestaurantReview {
  id: string
  mine?: boolean
  reported?: boolean
  reviewerName: string
  reviewerProfileImageUrl?: string
  rating: number
  date: string
  content: string
  images: string[]
  previewImageIds?: (number | undefined)[]
  keywords: string[]
}

export interface RestaurantRatingDistribution {
  five: number
  four: number
  three: number
  two: number
  one: number
}

export interface RestaurantDetail {
  saveCount?: number
  id: string
  name: string
  localName: string
  rating: number
  reviewCount: number
  ratingDistribution: RestaurantRatingDistribution
  summary: string
  address: string
  businessHoursSummary: string
  deposit: string
  detailDescription: string
  lastOrderTime?: string
  businessHours: {
    day: string
    hours: string
  }[]
  priceRange: string
  heroImages: (string | undefined)[]
  menus: RestaurantMenu[]
  reviews: RestaurantReview[]
}
