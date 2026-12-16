import { request } from '@/shared/api/request'
import type { components } from '@/shared/api/generated/openapi'

// HASHI-SERVER docs/support/event-banners.md (#358)
type BannerResponse = components['schemas']['AdminEventBannerResponse']
export type EventBanner = BannerResponse &
  Required<Pick<BannerResponse, 'bannerId' | 'imageAssetId' | 'active'>>
type BannerList = components['schemas']['AdminEventBannerListResponse']
type SaveBanner = components['schemas']['SaveEventBannerRequest']
const path = '/api/v1/admin/event-banners'
const requireBanner = (item: BannerResponse): EventBanner => {
  const { bannerId, imageAssetId, active } = item
  if (
    typeof bannerId !== 'number' ||
    !imageAssetId ||
    typeof active !== 'boolean'
  )
    throw new Error('배너 정보를 확인할 수 없습니다.')
  return { ...item, bannerId, imageAssetId, active }
}
export const getEventBanners = async (page: number) => {
  const result = await request<BannerList>(path, {
    searchParams: { page, size: 20 },
  })
  return { ...result, banners: (result.banners ?? []).map(requireBanner) }
}
export const getEventBanner = async (id: number, signal: AbortSignal) => {
  const banner = requireBanner(
    await request<BannerResponse>(`${path}/${id}`, {
      signal,
      cache: 'no-store',
    }),
  )
  if (banner.bannerId !== id)
    throw new Error('배너 상세 응답을 확인할 수 없습니다.')
  return banner
}

export type BannerChange =
  | ({
      kind: 'save'
      id?: number
      linkUrl: SaveBanner['linkUrl'] | null
    } & Pick<SaveBanner, 'imageAssetId'>)
  | { kind: 'activation'; id: number; active: boolean }
  | { kind: 'reorder'; bannerIds: number[] }

export const changeEventBanner = async (change: BannerChange) => {
  switch (change.kind) {
    case 'save': {
      const { id, imageAssetId, linkUrl } = change
      await request(id == null ? path : `${path}/${id}`, {
        method: id == null ? 'post' : 'put',
        json: { imageAssetId, linkUrl },
      })
      break
    }
    case 'activation':
      await request(`${path}/${change.id}/activation`, {
        method: change.active ? 'put' : 'delete',
      })
      break
    case 'reorder':
      await request(`${path}/active-order`, {
        method: 'put',
        json: { bannerIds: change.bannerIds },
      })
  }
}
