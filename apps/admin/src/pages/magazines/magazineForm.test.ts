import { describe, expect, it } from 'vitest'
import {
  createMagazineForm,
  toCreateMagazineBody,
  toUpdateMagazineBody,
  validateMagazineForm,
} from '@/pages/magazines/magazineForm'

const uploadedBanner = {
  assetId: 'magazines/tokyo.webp',
  fileUrl: 'https://cdn.example/tokyo.webp',
  fileName: 'tokyo.webp',
}

const uploadedThumbnail = {
  assetId: 'magazines/tokyo-thumbnail.webp',
  fileUrl: 'https://cdn.example/tokyo-thumbnail.webp',
  fileName: 'tokyo-thumbnail.webp',
}

describe('magazineForm', () => {
  it('rejects more than 20 card-news images for create and replacement but preserves untouched images', () => {
    const form = createMagazineForm()
    form.cardNews = Array.from({ length: 21 }, (_, index) => ({
      ...uploadedBanner,
      assetId: `card-${index}`,
    }))
    expect(
      validateMagazineForm(form, 'create', new Set()).cardNews,
    ).toBeTruthy()
    expect(
      validateMagazineForm(form, 'update', new Set()).cardNews,
    ).toBeUndefined()
    form.replaceCardNews = true
    expect(
      validateMagazineForm(form, 'update', new Set()).cardNews,
    ).toBeTruthy()
    form.cardNews.pop()
    expect(
      validateMagazineForm(form, 'update', new Set()).cardNews,
    ).toBeUndefined()
  })
  it('serializes the banner and thumbnail asset IDs for create', () => {
    expect(
      toCreateMagazineBody({
        ...createMagazineForm(),
        title: '도쿄의 밤',
        banner: uploadedBanner,
        thumbnail: uploadedThumbnail,
        existingBannerUrl: null,
        existingThumbnailUrl: null,
        instagramRedirectUrl: 'https://instagram.com/p/hashi',
      }),
    ).toEqual({
      title: '도쿄의 밤',
      bannerImageAssetId: 'magazines/tokyo.webp',
      thumbnailImageAssetId: 'magazines/tokyo-thumbnail.webp',
      instagramRedirectUrl: 'https://instagram.com/p/hashi',
      content: '',
      hashtags: [],
      restaurantIds: [],
      cardNews: [],
    })
  })

  it('submits restored production photo keys alongside newly uploaded assets', () => {
    const legacy = {
      fileKey: 'magazines/legacy.webp',
      fileUrl: 'https://cdn.example/legacy.webp',
      fileName: 'legacy.webp',
    }
    const form = {
      ...createMagazineForm(),
      title: '저장해 둔 글',
      banner: legacy,
      thumbnail: uploadedThumbnail,
      instagramRedirectUrl: 'https://instagram.com/p/hashi',
      cardNews: [uploadedBanner, legacy],
    }

    expect(validateMagazineForm(form, 'create', new Set())).toEqual({})
    const body = toCreateMagazineBody(form)
    expect(body).toMatchObject({
      bannerKey: 'magazines/legacy.webp',
      thumbnailImageAssetId: uploadedThumbnail.assetId,
      cardNews: [
        { imageAssetId: uploadedBanner.assetId },
        { imageKey: 'magazines/legacy.webp' },
      ],
    })
    expect(body).not.toHaveProperty('bannerImageAssetId')
  })

  it('omits untouched fields and banner from update', () => {
    const form = createMagazineForm()
    form.title = '새 제목'

    expect(toUpdateMagazineBody(form, new Set(['title']))).toEqual({
      title: '새 제목',
    })
  })

  it('requires a valid http URL, uploaded banner, and uploaded thumbnail for create', () => {
    const form = createMagazineForm()
    form.title = '도쿄의 밤'
    form.instagramRedirectUrl = 'javascript:alert(1)'

    expect(validateMagazineForm(form, 'create', new Set())).toMatchObject({
      banner: expect.any(String),
      thumbnail: expect.any(String),
      instagramRedirectUrl: expect.any(String),
    })
  })

  it('serializes a newly uploaded thumbnail for update', () => {
    const form = createMagazineForm()
    form.thumbnail = uploadedThumbnail

    expect(toUpdateMagazineBody(form, new Set())).toEqual({
      thumbnailImageAssetId: 'magazines/tokyo-thumbnail.webp',
    })
  })

  it('rejects duplicate images and invalid or excess restaurant selections', () => {
    const form = createMagazineForm()
    form.replaceCardNews = true
    form.cardNews = [uploadedBanner, uploadedBanner]
    form.restaurants = [1001, 1001, 0, Number.MAX_SAFE_INTEGER + 1].map(
      (restaurantId) => ({ restaurantId, name: '식당' }),
    )
    form.hashtags = '도쿄, 도쿄'
    expect(
      validateMagazineForm(
        form,
        'update',
        new Set(['restaurantIds', 'hashtags']),
      ),
    ).toMatchObject({
      cardNews: expect.any(String),
      restaurantIds: expect.any(String),
      hashtags: expect.any(String),
    })
    form.restaurants = Array.from({ length: 11 }, (_, index) => ({
      restaurantId: index + 1,
      name: '식당',
    }))
    expect(
      validateMagazineForm(form, 'update', new Set(['restaurantIds']))
        .restaurantIds,
    ).toBeTruthy()
  })
})
