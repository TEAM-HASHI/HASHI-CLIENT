import type {
  RestaurantCatalogItem,
  RestaurantMenuData,
  RestaurantStoreInformationData,
  RestaurantSummaryData,
} from '@/pages/restaurants/api/restaurantCatalogApi'
import {
  normalizeRestaurantFoodCategory,
  normalizeRestaurantGenre,
} from '@/pages/restaurants/restaurantOptions'

export interface RestaurantPrefillImage {
  restaurantImageId?: number
  sourceUrl?: string
}

export interface RestaurantPrefillMenu {
  name: string
  description: string
  menuId?: number
  image: { sourceUrl?: string; assetId?: string } | null
  priceCurrency: string
  priceAmount: number | null
  main: boolean
}

export interface RestaurantPrefillView {
  restaurantId: number
  name: string
  localName: string
  summary: string
  description: string
  address: string
  area: string
  genre: string
  foodCategory: string
  priceCurrency: string
  minPrice: number | null
  maxPrice: number | null
  images: RestaurantPrefillImage[]
  menus: RestaurantPrefillMenu[]
  hashtags: string[]
  curationTypes: string[]
  businessHours: NonNullable<RestaurantStoreInformationData['businessHours']>
}

interface RestaurantPrefillSource {
  listItem: RestaurantCatalogItem | null
  summary: RestaurantSummaryData
  storeInformation: RestaurantStoreInformationData
  menus: RestaurantMenuData[]
}

export const toRestaurantPrefillView = ({
  listItem,
  summary,
  storeInformation,
  menus,
}: RestaurantPrefillSource): RestaurantPrefillView => ({
  restaurantId: summary.restaurantId ?? listItem?.restaurantId ?? 0,
  name: summary.name ?? listItem?.name ?? '',
  localName: summary.localName ?? '',
  summary: summary.summary ?? listItem?.summary ?? '',
  description: storeInformation.description ?? '',
  address: summary.address ?? '',
  area: listItem?.area ?? '',
  genre: normalizeRestaurantGenre(listItem?.genre),
  foodCategory:
    normalizeRestaurantFoodCategory(summary.foodCategory) ||
    normalizeRestaurantFoodCategory(listItem?.foodCategory),
  priceCurrency: storeInformation.priceRange?.currency ?? '',
  minPrice: storeInformation.priceRange?.minPrice ?? null,
  maxPrice: storeInformation.priceRange?.maxPrice ?? null,
  images: summary.heroImages?.length
    ? summary.heroImages.map(({ restaurantImageId, image, legacyUrl }) => ({
        restaurantImageId,
        sourceUrl: image ? image.defaultSource?.url : legacyUrl,
      }))
    : (summary.imageUrls ?? listItem?.imageUrls ?? []).map((sourceUrl) => ({
        sourceUrl,
      })),
  menus: menus.map((menu) => ({
    menuId: menu.menuId,
    name: menu.name ?? '',
    description: menu.description ?? '',
    image:
      menu.listImage || menu.imageUrl
        ? {
            sourceUrl: menu.listImage?.defaultSource?.url ?? menu.imageUrl,
            assetId:
              menu.listImage?.status === 'READY'
                ? menu.listImage.assetId
                : undefined,
          }
        : null,
    priceCurrency: menu.currency ?? '',
    priceAmount: menu.price ?? null,
    main: menu.main ?? false,
  })),
  hashtags: listItem?.hashtags ?? [],
  curationTypes: [],
  businessHours: storeInformation.businessHours ?? [],
})
