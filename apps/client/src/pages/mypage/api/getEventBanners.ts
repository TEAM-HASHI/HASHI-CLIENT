import { request } from '@/shared/api/request'

// 서버 #358의 EventBannerListResponse.Item은 Swagger에서 동명의 공지 Item으로 생성된다.
export type EventBanner = {
  bannerId: number
  imageUrl: string
  linkUrl?: string | null
}

export const getEventBanners = async () => {
  const response = await request<{ banners?: EventBanner[] }>(
    '/api/v1/event-banners',
  )
  return (response?.banners ?? [])
    .slice(0, 5)
    .filter(
      (banner) =>
        Number.isSafeInteger(banner?.bannerId) &&
        Boolean(banner.imageUrl?.trim()),
    )
}
