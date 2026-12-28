import { describe, expect, it } from 'vitest'
import {
  createRestaurantForm,
  createRestaurantFormFromPrefill,
  getDuplicateRestaurantField,
  toCreateRestaurantBody,
  toUpdateRestaurantBody,
  validateRestaurantForm,
  type RestaurantDirtyFields,
  type RestaurantReplacementFlags,
} from '@/pages/restaurants/restaurantForm'
import {
  CURATION_OPTIONS,
  CURRENCY_OPTIONS,
  GENRE_OPTIONS,
  PLACE_TYPE_OPTIONS,
} from '@/pages/restaurants/restaurantOptions'
import { AdminApiRequestError } from '@/shared/api/request'

const replacements: RestaurantReplacementFlags = {
  images: false,
  menus: false,
  hashtags: false,
  curationTypes: false,
  businessHours: false,
}

const createValidForm = () => {
  const form = createRestaurantForm()
  form.name = '하시 스시'
  form.localName = 'ハシ寿司'
  form.summary = '현지 스시 전문점'
  form.description = '제철 생선을 사용합니다.'
  form.address = '東京都渋谷区1-1-1'
  form.area = '시부야'
  form.genre = 'sushi'
  form.foodCategory = 'sushi'
  form.placeType = 'cafe'
  form.priceCurrency = 'JPY'
  form.minPrice = '3000'
  form.maxPrice = '8000'
  form.images = [
    {
      assetId: 'uploads/restaurants/2026/07/12/a.webp',
      fileUrl: 'https://cdn.example/a.webp',
      fileName: 'a.webp',
    },
  ]
  form.hashtags = '현지인맛집'
  form.curationTypes = ['hashi-pick']
  return form
}

describe('restaurant options', () => {
  it('uses the exact backend values', () => {
    expect(GENRE_OPTIONS.map(({ value }) => value)).toEqual([
      'sushi',
      'noodle',
      'rice-bowl',
      'nabe',
      'fried',
      'grill',
      'etc',
    ])
    expect(CURRENCY_OPTIONS.map(({ value }) => value)).toEqual([
      'JPY',
      'KRW',
      'USD',
    ])
    expect(PLACE_TYPE_OPTIONS.map(({ value }) => value)).toEqual([
      'restaurant',
      'cafe',
      'bar',
    ])
    expect(CURATION_OPTIONS.map(({ value }) => value)).toEqual([
      'sns-hot',
      'popular',
      'hashi-pick',
      'today-restaurant',
    ])
  })
})

describe('restaurant form serializers', () => {
  it('does not invent sushi when public prefill categories are unavailable', () => {
    const form = createRestaurantFormFromPrefill({
      restaurantId: 12,
      name: '하시 식당',
      localName: 'HASHI',
      summary: '소개',
      description: '설명',
      address: '주소',
      area: '도쿄',
      genre: '',
      foodCategory: '',
      priceCurrency: 'JPY',
      minPrice: 1000,
      maxPrice: 2000,
      images: [],
      menus: [],
      hashtags: [],
      curationTypes: [],
      businessHours: [],
    })

    expect(form.genre).toBe('')
    expect(form.foodCategory).toBe('')
    expect(form.placeType).toBe('')
  })

  it('serializes create fields using only the current backend names', () => {
    expect(toCreateRestaurantBody(createValidForm())).toEqual({
      name: '하시 스시',
      localName: 'ハシ寿司',
      summary: '현지 스시 전문점',
      description: '제철 생선을 사용합니다.',
      address: '東京都渋谷区1-1-1',
      area: '시부야',
      genre: 'sushi',
      foodCategory: 'sushi',
      placeType: 'cafe',
      priceCurrency: 'JPY',
      minPrice: 3000,
      maxPrice: 8000,
      imageAssetIds: ['uploads/restaurants/2026/07/12/a.webp'],
      menus: [],
      hashtags: ['현지인맛집'],
      curationTypes: ['hashi-pick'],
      businessHours: expect.arrayContaining([
        {
          dayOfWeek: 'MONDAY',
          closed: false,
          openTime: '11:00',
          closeTime: '22:00',
        },
      ]),
    })
  })

  it('submits restored production photo keys without treating them as asset IDs', () => {
    const form = createValidForm()
    const image = {
      fileKey: 'restaurants/legacy.webp',
      fileUrl: 'https://cdn.example/legacy.webp',
      fileName: 'legacy.webp',
    }
    form.images = [image]
    form.menus = [
      {
        name: '스시',
        description: '오늘의 메뉴',
        image,
        existingImageUrl: null,
        priceCurrency: 'JPY',
        priceAmount: '1000',
        main: true,
      },
    ]

    expect(
      validateRestaurantForm(form, 'create', replacements, {
        pendingCount: 0,
        failedCount: 0,
      }).images,
    ).toBeUndefined()
    const body = toCreateRestaurantBody(form)
    expect(body.imageKeys).toEqual(['restaurants/legacy.webp'])
    expect(body).not.toHaveProperty('imageAssetIds')
    expect(body.menus?.[0]).toHaveProperty(
      'imageKey',
      'restaurants/legacy.webp',
    )
    expect(body.menus?.[0]).not.toHaveProperty('imageAssetId')
  })

  it('blocks a mixed legacy and asset photo list without losing either image', () => {
    const form = createValidForm()
    form.images.push({
      fileKey: 'restaurants/legacy.webp',
      fileUrl: 'https://cdn.example/legacy.webp',
      fileName: 'legacy.webp',
    })

    expect(
      validateRestaurantForm(form, 'create', replacements, {
        pendingCount: 0,
        failedCount: 0,
      }).images,
    ).toContain('이전 사진을 모두 교체')
    expect(() => toCreateRestaurantBody(form)).toThrow('이전 사진을 모두 교체')
    expect(form.images).toHaveLength(2)
  })

  it('serializes comma-separated hashtags as separate trimmed values', () => {
    const form = createValidForm()
    form.hashtags = ' 스시, , 현지인맛집, '

    expect(toCreateRestaurantBody(form).hashtags).toEqual([
      '스시',
      '현지인맛집',
    ])
    expect(
      toUpdateRestaurantBody(form, new Set(), {
        ...replacements,
        hashtags: true,
      }).hashtags,
    ).toEqual(['스시', '현지인맛집'])
  })

  it('joins prefilled hashtags into the editable input value', () => {
    const form = createRestaurantFormFromPrefill({
      restaurantId: 12,
      name: '하시 식당',
      localName: 'HASHI',
      summary: '소개',
      description: '설명',
      address: '주소',
      area: '도쿄',
      genre: 'sushi',
      foodCategory: 'sushi',
      priceCurrency: 'JPY',
      minPrice: 1_000,
      maxPrice: 2_000,
      images: [],
      menus: [],
      hashtags: ['스시', '현지인맛집'],
      curationTypes: [],
      businessHours: [],
    })

    expect(form.hashtags).toBe('스시, 현지인맛집')
  })

  it('omits unchanged scalars and disabled replacement collections', () => {
    const form = createValidForm()
    const dirtyFields: RestaurantDirtyFields = new Set(['name'])

    expect(toUpdateRestaurantBody(form, dirtyFields, replacements)).toEqual({
      name: '하시 스시',
    })
    expect(
      toUpdateRestaurantBody(form, new Set(['placeType']), replacements),
    ).toEqual({ placeType: 'cafe' })
  })

  it('sends ordered asset references when image replacement is enabled', () => {
    const form = createValidForm()

    expect(
      toUpdateRestaurantBody(form, new Set(), {
        ...replacements,
        images: true,
        businessHours: true,
      }),
    ).toMatchObject({
      images: [{ imageAssetId: 'uploads/restaurants/2026/07/12/a.webp' }],
      businessHours: expect.arrayContaining([
        expect.objectContaining({ dayOfWeek: 'SUNDAY' }),
      ]),
    })
  })

  it('replaces the selected restaurant photo in place', () => {
    const form = createValidForm()
    form.existingImages = [
      { restaurantImageId: 1, sourceUrl: null },
      { restaurantImageId: 2, sourceUrl: null, replacement: form.images[0] },
      { restaurantImageId: 3, sourceUrl: null },
      { restaurantImageId: 4, sourceUrl: null, removed: true },
    ]
    form.images = []

    expect(
      toUpdateRestaurantBody(form, new Set(), {
        ...replacements,
        images: true,
      }),
    ).toEqual({
      images: [
        { restaurantImageId: 1 },
        { imageAssetId: 'uploads/restaurants/2026/07/12/a.webp' },
        { restaurantImageId: 3 },
      ],
    })
  })

  it('does not infer a retained restaurant photo ID from a URL', () => {
    const form = createValidForm()
    form.existingImages = [{ sourceUrl: 'https://cdn.example/photo.webp' }]

    expect(() =>
      toUpdateRestaurantBody(form, new Set(), {
        ...replacements,
        images: true,
      }),
    ).toThrow('기존 식당 사진의 ID')
  })

  it('sends existing menu photo assets with text and price changes', () => {
    const form = createValidForm()
    form.menus = [
      {
        menuId: 7,
        name: '스시',
        description: '새 설명',
        existingImageUrl: 'https://cdn.example/menu.png',
        existingImageAssetId: 'existing-menu-asset',
        image: null,
        priceCurrency: 'JPY',
        priceAmount: '2000',
        main: true,
      },
    ]
    const result = toUpdateRestaurantBody(form, new Set(), {
      ...replacements,
      menus: true,
    })
    expect(result.menus?.[0]).toMatchObject({
      menuId: 7,
      description: '새 설명',
      imageAssetId: 'existing-menu-asset',
      priceAmount: 2000,
    })
    expect(result.menus?.[0]).not.toHaveProperty('imageKey')
  })

  it('does not submit a menu update that would clear a URL-only photo', () => {
    const form = createValidForm()
    form.menus[0] = {
      menuId: 7,
      name: '스시',
      description: '새 설명',
      existingImageUrl: 'https://cdn.example/legacy-menu.png',
      image: null,
      priceCurrency: 'JPY',
      priceAmount: '2000',
      main: true,
    }

    expect(() =>
      toUpdateRestaurantBody(form, new Set(), { ...replacements, menus: true }),
    ).toThrow('기존 메뉴 사진의 ID')
  })
})

describe('restaurant form validation', () => {
  it.each([
    'a,b,c,d',
    '#스시',
    '스시 맛집',
    '🍣',
    'Sushi,sushi',
    '스시, 스시',
    '가'.repeat(21),
  ])('rejects hashtags outside the product policy: %s', (hashtags) => {
    const form = createValidForm()
    form.hashtags = hashtags
    expect(
      validateRestaurantForm(form, 'create', replacements, {
        pendingCount: 0,
        failedCount: 0,
      }).hashtags,
    ).toBeDefined()
  })

  it('accepts three distinct trimmed Korean, English and numeric hashtags', () => {
    const form = createValidForm()
    form.hashtags = ' 스시 , Sushi123, 맛집2 '
    expect(
      validateRestaurantForm(form, 'create', replacements, {
        pendingCount: 0,
        failedCount: 0,
      }).hashtags,
    ).toBeUndefined()
    expect(toCreateRestaurantBody(form).hashtags).toEqual([
      '스시',
      'Sushi123',
      '맛집2',
    ])
  })

  it('rejects missing required create fields and uploads', () => {
    const errors = validateRestaurantForm(
      createRestaurantForm(),
      'create',
      replacements,
      { pendingCount: 0, failedCount: 0 },
    )

    expect(errors.name).toBeDefined()
    expect(errors.images).toBeDefined()
    expect(errors.placeType).toBeUndefined()
    expect(errors.hashtags).toBeDefined()
  })

  it('rejects invalid prices, hours, and unfinished uploads', () => {
    const form = createValidForm()
    form.minPrice = '9000'
    form.maxPrice = '8000'
    form.businessHours[0] = {
      ...form.businessHours[0]!,
      openTime: '22:00',
      closeTime: '11:00',
      breakStart: '12:00',
      breakEnd: '',
    }

    const errors = validateRestaurantForm(form, 'create', replacements, {
      pendingCount: 1,
      failedCount: 1,
    })

    expect(errors.priceRange).toBeDefined()
    expect(errors.businessHours).toBeDefined()
    expect(errors.uploads).toBeDefined()
  })
})

describe('restaurant duplicate errors', () => {
  const conflict = (code: string) =>
    new AdminApiRequestError(409, {
      success: false,
      code,
      message: '중복',
      data: null,
      timestamp: '2026-09-27T00:00:00',
      path: '/api/v1/admin/restaurants',
    })

  it('maps duplicate conflict codes to the basic step field', () => {
    expect(getDuplicateRestaurantField(conflict('RESTAURANT-020'))).toBe('name')
    expect(getDuplicateRestaurantField(conflict('RESTAURANT-021'))).toBe(
      'address',
    )
  })

  it('ignores other errors', () => {
    expect(getDuplicateRestaurantField(conflict('MEDIA-006'))).toBeUndefined()
    expect(getDuplicateRestaurantField(new Error('network'))).toBeUndefined()
  })
})
