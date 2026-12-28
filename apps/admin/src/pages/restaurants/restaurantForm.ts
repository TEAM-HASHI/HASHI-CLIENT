import type { RestaurantPrefillView } from '@/pages/restaurants/restaurantViewModel'
import { AdminApiRequestError } from '@/shared/api/request'
import type {
  CreateRestaurantBody,
  UpdateRestaurantBody,
} from '@/shared/api/restaurantApi'
import type { RegistrationImage } from '@/shared/api/uploadApi'

type BusinessHourBody = CreateRestaurantBody['businessHours'][number]
type DayOfWeek = BusinessHourBody['dayOfWeek']
type MenuBody = NonNullable<CreateRestaurantBody['menus']>[number]

export interface RestaurantBusinessHourForm {
  dayOfWeek: DayOfWeek
  openTime: string
  closeTime: string
  breakStart: string
  breakEnd: string
  closed: boolean
}

export interface RestaurantMenuForm {
  menuId?: number
  name: string
  description: string
  image: RegistrationImage | null
  existingImageUrl: string | null
  existingImageAssetId?: string
  priceCurrency: string
  priceAmount: string
  main: boolean
}

export interface RestaurantScalarFields {
  name: string
  localName: string
  summary: string
  description: string
  address: string
  area: string
  genre: string
  foodCategory: string
  placeType: string
  priceCurrency: string
  minPrice: string
  maxPrice: string
}

export interface RestaurantFormState extends RestaurantScalarFields {
  images: RegistrationImage[]
  existingImages: {
    restaurantImageId?: number
    sourceUrl: string | null
    replacement?: RegistrationImage
    removed?: boolean
  }[]
  menus: RestaurantMenuForm[]
  hashtags: string
  curationTypes: string[]
  businessHours: RestaurantBusinessHourForm[]
}

export interface RestaurantReplacementFlags {
  images: boolean
  menus: boolean
  hashtags: boolean
  curationTypes: boolean
  businessHours: boolean
}

export type RestaurantDirtyFields = Set<keyof RestaurantScalarFields>

export interface FormUploadStatus {
  pendingCount: number
  failedCount: number
}

export type RestaurantFormErrors = Record<string, string>

const DAYS: DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
]

const createBusinessHours = (): RestaurantBusinessHourForm[] =>
  DAYS.map((dayOfWeek) => ({
    dayOfWeek,
    openTime: '11:00',
    closeTime: '22:00',
    breakStart: '',
    breakEnd: '',
    closed: false,
  }))

export const createRestaurantForm = (): RestaurantFormState => ({
  name: '',
  localName: '',
  summary: '',
  description: '',
  address: '',
  area: '',
  genre: 'sushi',
  foodCategory: 'sushi',
  placeType: 'restaurant',
  priceCurrency: 'JPY',
  minPrice: '',
  maxPrice: '',
  images: [],
  existingImages: [],
  menus: [],
  hashtags: '',
  curationTypes: [],
  businessHours: createBusinessHours(),
})

export const createRestaurantFormFromPrefill = (
  view: RestaurantPrefillView,
): RestaurantFormState => {
  const defaultHours = createBusinessHours()
  const hoursByDay = new Map(
    view.businessHours.map((hour) => [hour.dayOfWeek, hour]),
  )

  return {
    name: view.name,
    localName: view.localName,
    summary: view.summary,
    description: view.description,
    address: view.address,
    area: view.area,
    genre: view.genre,
    foodCategory: view.foodCategory,
    // 공개 API가 placeType을 내려주지 않아 비워두고, 선택했을 때만 PATCH에 포함한다.
    placeType: '',
    priceCurrency: view.priceCurrency || 'JPY',
    minPrice: view.minPrice == null ? '' : String(view.minPrice),
    maxPrice: view.maxPrice == null ? '' : String(view.maxPrice),
    images: [],
    existingImages: view.images,
    menus: view.menus.map((menu) => ({
      menuId: menu.menuId,
      name: menu.name,
      description: menu.description,
      image: null,
      existingImageUrl: menu.image?.sourceUrl ?? null,
      existingImageAssetId: menu.image?.assetId,
      priceCurrency: menu.priceCurrency || 'JPY',
      priceAmount: menu.priceAmount == null ? '' : String(menu.priceAmount),
      main: menu.main,
    })),
    hashtags: view.hashtags.join(', '),
    curationTypes: view.curationTypes,
    businessHours: defaultHours.map((fallback) => {
      const value = hoursByDay.get(fallback.dayOfWeek)
      return value
        ? {
            dayOfWeek: fallback.dayOfWeek,
            openTime: value.openTime ?? '',
            closeTime: value.closeTime ?? '',
            breakStart: value.breakStart ?? '',
            breakEnd: value.breakEnd ?? '',
            closed: value.closed ?? false,
          }
        : fallback
    }),
  }
}

const parseMoney = (value: string, fieldName: string) => {
  const amount = Number(value)
  if (!value.trim() || !Number.isFinite(amount) || amount < 0) {
    throw new Error(`${fieldName}은(는) 0 이상의 숫자여야 합니다.`)
  }
  return amount
}

const serializeBusinessHours = (
  hours: RestaurantBusinessHourForm[],
): BusinessHourBody[] =>
  hours.map((hour) => {
    if (hour.closed) {
      return { dayOfWeek: hour.dayOfWeek, closed: true }
    }

    return {
      dayOfWeek: hour.dayOfWeek,
      closed: false,
      openTime: hour.openTime,
      closeTime: hour.closeTime,
      ...(hour.breakStart && hour.breakEnd
        ? { breakStart: hour.breakStart, breakEnd: hour.breakEnd }
        : {}),
    }
  })

const missingMenuImageReference = (menu: RestaurantMenuForm) =>
  menu.menuId != null &&
  !menu.image &&
  !menu.existingImageAssetId &&
  !!menu.existingImageUrl

// Swagger flattens the create and update menu DTOs under the same schema name.
const serializeMenus = (
  menus: RestaurantMenuForm[],
  keepExistingIds = false,
): (MenuBody & { menuId?: number })[] =>
  menus.map((menu) => ({
    ...(keepExistingIds && menu.menuId != null ? { menuId: menu.menuId } : {}),
    name: menu.name.trim(),
    description: menu.description.trim(),
    ...menuImageReference(menu, keepExistingIds),
    priceCurrency: menu.priceCurrency,
    priceAmount: parseMoney(menu.priceAmount, '메뉴 가격'),
    main: menu.main,
  }))

const menuImageReference = (
  menu: RestaurantMenuForm,
  keepExistingIds: boolean,
) => {
  if (menu.image?.fileKey) return { imageKey: menu.image.fileKey }
  const assetId =
    menu.image?.assetId ?? (keepExistingIds ? menu.existingImageAssetId : null)
  return assetId ? { imageAssetId: assetId } : {}
}

const serializeRestaurantImages = (
  form: RestaurantFormState,
): NonNullable<UpdateRestaurantBody['images']> => [
  ...form.existingImages
    .filter((photo) => !photo.removed)
    .map((photo) => {
      if (photo.replacement?.assetId)
        return { imageAssetId: photo.replacement.assetId }
      if (photo.restaurantImageId == null)
        throw new Error('기존 식당 사진의 ID가 없어 유지할 수 없어요.')
      return { restaurantImageId: photo.restaurantImageId }
    }),
  ...form.images.map(({ assetId }) => {
    if (!assetId) throw new Error(legacyRestaurantImageMessage)
    return { imageAssetId: assetId }
  }),
]

export const parseRestaurantHashtags = (value: string): string[] =>
  value
    .split(',')
    .map((hashtag) => hashtag.trim())
    .filter(Boolean)

const legacyRestaurantImageMessage =
  '임시저장된 식당 사진과 새로 올린 사진을 함께 등록할 수 없어요. 새 사진을 쓰려면 이전 사진을 모두 교체해주세요.'

const hasMixedRestaurantImages = (images: RegistrationImage[]) =>
  images.some(({ fileKey }) => fileKey != null) &&
  images.some(({ assetId }) => assetId != null)

const createRestaurantImageFields = (images: RegistrationImage[]) => {
  if (hasMixedRestaurantImages(images))
    throw new Error(legacyRestaurantImageMessage)

  const imageKeys = images.flatMap(({ fileKey }) => (fileKey ? [fileKey] : []))
  if (imageKeys.length > 0) return { imageKeys }
  return {
    imageAssetIds: images.flatMap(({ assetId }) => (assetId ? [assetId] : [])),
  }
}

export const toCreateRestaurantBody = (
  form: RestaurantFormState,
): CreateRestaurantBody => ({
  name: form.name.trim(),
  localName: form.localName.trim(),
  summary: form.summary.trim(),
  description: form.description.trim(),
  address: form.address.trim(),
  area: form.area.trim(),
  genre: form.genre,
  foodCategory: form.foodCategory,
  placeType: form.placeType,
  priceCurrency: form.priceCurrency,
  minPrice: parseMoney(form.minPrice, '최소 가격'),
  maxPrice: parseMoney(form.maxPrice, '최대 가격'),
  ...createRestaurantImageFields(form.images),
  menus: serializeMenus(form.menus),
  hashtags: parseRestaurantHashtags(form.hashtags),
  curationTypes: form.curationTypes,
  businessHours: serializeBusinessHours(form.businessHours),
})

export const toUpdateRestaurantBody = (
  form: RestaurantFormState,
  dirtyFields: RestaurantDirtyFields,
  replacements: RestaurantReplacementFlags,
): UpdateRestaurantBody => {
  const body: UpdateRestaurantBody = {}

  dirtyFields.forEach((field) => {
    if (field === 'minPrice' || field === 'maxPrice') {
      body[field] = parseMoney(
        form[field],
        field === 'minPrice' ? '최소 가격' : '최대 가격',
      )
      return
    }
    body[field] = form[field].trim()
  })

  if (replacements.images) {
    body.images = serializeRestaurantImages(form)
  }
  if (replacements.menus) {
    if (form.menus.some(missingMenuImageReference))
      throw new Error('기존 메뉴 사진의 ID가 없어 유지할 수 없어요.')
    body.menus = serializeMenus(form.menus, true)
  }
  if (replacements.hashtags) {
    body.hashtags = parseRestaurantHashtags(form.hashtags)
  }
  if (replacements.curationTypes) {
    body.curationTypes = form.curationTypes
  }
  if (replacements.businessHours) {
    body.businessHours = serializeBusinessHours(form.businessHours)
  }

  if (Object.keys(body).length === 0) {
    throw new Error('수정할 필드를 하나 이상 선택해주세요.')
  }

  return body
}

// 서버 중복 검사(#230) 409 코드 → 기본 정보 단계에서 고칠 필드
const DUPLICATE_FIELD_BY_CODE: Partial<
  Record<string, keyof RestaurantScalarFields>
> = {
  'RESTAURANT-020': 'name',
  'RESTAURANT-021': 'address',
}

export const getDuplicateRestaurantField = (error: unknown) =>
  error instanceof AdminApiRequestError
    ? DUPLICATE_FIELD_BY_CODE[error.responseBody?.code ?? '']
    : undefined

const hasInvalidLength = (value: string, max: number) =>
  value.trim().length === 0 || value.trim().length > max

const validateHours = (hours: RestaurantBusinessHourForm[]) => {
  if (
    hours.length !== DAYS.length ||
    new Set(hours.map(({ dayOfWeek }) => dayOfWeek)).size !== DAYS.length
  ) {
    return false
  }

  return hours.every((hour) => {
    if (hour.closed) {
      return (
        !hour.openTime && !hour.closeTime && !hour.breakStart && !hour.breakEnd
      )
    }
    if (!hour.openTime || !hour.closeTime || hour.openTime >= hour.closeTime) {
      return false
    }
    if (Boolean(hour.breakStart) !== Boolean(hour.breakEnd)) {
      return false
    }
    if (hour.breakStart && hour.breakEnd) {
      return (
        hour.openTime <= hour.breakStart &&
        hour.breakStart < hour.breakEnd &&
        hour.breakEnd <= hour.closeTime
      )
    }
    return true
  })
}

export const validateRestaurantForm = (
  form: RestaurantFormState,
  mode: 'create' | 'update',
  replacements: RestaurantReplacementFlags,
  uploadStatus: FormUploadStatus,
  dirtyFields: RestaurantDirtyFields = new Set(),
): RestaurantFormErrors => {
  const errors: RestaurantFormErrors = {}
  const needsScalar = (field: keyof RestaurantScalarFields) =>
    mode === 'create' || dirtyFields.has(field)
  const hashtags = parseRestaurantHashtags(form.hashtags)

  const textLimits: Array<[keyof RestaurantScalarFields, number]> = [
    ['name', 100],
    ['localName', 100],
    ['summary', 100],
    ['description', 500],
    ['address', 255],
    ['area', 20],
  ]
  textLimits.forEach(([field, max]) => {
    if (needsScalar(field) && hasInvalidLength(form[field], max)) {
      errors[field] = `필수 입력이며 ${max}자 이하여야 합니다.`
    }
  })

  if (needsScalar('genre') && !form.genre) errors.genre = '장르를 선택해주세요.'
  if (needsScalar('foodCategory') && !form.foodCategory) {
    errors.foodCategory = '음식 카테고리를 선택해주세요.'
  }
  if (needsScalar('placeType') && !form.placeType) {
    errors.placeType = '음식점 분류를 선택해주세요.'
  }
  if (needsScalar('priceCurrency') && form.priceCurrency.length !== 3) {
    errors.priceCurrency = '통화를 선택해주세요.'
  }

  if (mode === 'create') {
    const minPrice = Number(form.minPrice)
    const maxPrice = Number(form.maxPrice)
    if (
      !form.minPrice.trim() ||
      !form.maxPrice.trim() ||
      !Number.isFinite(minPrice) ||
      !Number.isFinite(maxPrice) ||
      minPrice < 0 ||
      maxPrice < 0 ||
      minPrice > maxPrice
    ) {
      errors.priceRange = '가격 범위를 올바르게 입력해주세요.'
    }
  } else {
    const invalidDirtyPrice = (field: 'minPrice' | 'maxPrice') => {
      if (!dirtyFields.has(field)) return false
      const value = Number(form[field])
      return !form[field].trim() || !Number.isFinite(value) || value < 0
    }
    if (
      invalidDirtyPrice('minPrice') ||
      invalidDirtyPrice('maxPrice') ||
      (form.minPrice.trim() &&
        form.maxPrice.trim() &&
        Number(form.minPrice) > Number(form.maxPrice))
    ) {
      errors.priceRange = '가격 범위를 올바르게 입력해주세요.'
    }
  }

  const retainedImages = form.existingImages.filter((photo) => !photo.removed)
  if (mode === 'create' && hasMixedRestaurantImages(form.images)) {
    errors.images = legacyRestaurantImageMessage
  } else if (
    (mode === 'create' || replacements.images) &&
    form.images.length + retainedImages.length === 0
  ) {
    errors.images = '식당 이미지를 한 장 이상 업로드해주세요.'
  } else if (
    replacements.images &&
    retainedImages.some(
      (photo) => !photo.replacement && photo.restaurantImageId == null,
    )
  ) {
    errors.images = 'ID가 없는 기존 식당 사진은 교체하거나 제외해주세요.'
  }
  if (mode === 'create' || replacements.hashtags) {
    const normalizedHashtags = hashtags.map((hashtag) => hashtag.toLowerCase())
    if (
      hashtags.length === 0 ||
      hashtags.length > 3 ||
      hashtags.some(
        (hashtag) =>
          hashtag.length > 20 || !/^[가-힣a-zA-Z0-9]+$/.test(hashtag),
      ) ||
      new Set(normalizedHashtags).size !== hashtags.length
    ) {
      errors.hashtags =
        '해시태그는 중복 없이 최대 3개, 각 20자 이하의 한글·영문·숫자로 입력해주세요. (# 제외)'
    }
  }
  if (
    (mode === 'create' || replacements.businessHours) &&
    !validateHours(form.businessHours)
  ) {
    errors.businessHours = '7개 요일의 영업시간을 올바르게 입력해주세요.'
  }
  if (
    (mode === 'create' || replacements.menus) &&
    form.menus.some((menu) => {
      const price = Number(menu.priceAmount)
      return (
        !menu.name.trim() ||
        menu.name.trim().length > 100 ||
        !menu.description.trim() ||
        menu.description.trim().length > 500 ||
        !menu.priceAmount.trim() ||
        !Number.isFinite(price) ||
        price < 0 ||
        menu.priceCurrency.length !== 3
      )
    })
  ) {
    errors.menus = '메뉴명, 설명, 통화, 가격을 올바르게 입력해주세요.'
  }
  if (replacements.menus && form.menus.some(missingMenuImageReference)) {
    errors.menus = 'ID가 없는 기존 메뉴 사진은 새 사진으로 교체해주세요.'
  }
  if (uploadStatus.pendingCount > 0 || uploadStatus.failedCount > 0) {
    errors.uploads = '업로드 중이거나 실패한 이미지를 확인해주세요.'
  }

  return errors
}
