import { request } from '@/shared/api/request'

// HASHI-SERVER docs/support/event-banners.md (#358)
export interface EventBanner {
  bannerId: number
  imageAssetId: string
  imageUrl?: string | null
  linkUrl?: string | null
  active: boolean
  displayOrder?: number | null
}
interface BannerList {
  banners: EventBanner[]
  page: number
  totalPages: number
  totalCount: number
}
const path = '/api/v1/admin/event-banners'
export const getEventBanners = (page: number) =>
  request<BannerList>(path, { searchParams: { page, size: 20 } })

export type BannerChange =
  | { kind: 'save'; id?: number; imageAssetId: string; linkUrl: string | null }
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
