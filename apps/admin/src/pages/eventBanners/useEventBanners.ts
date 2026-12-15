import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  changeEventBanner,
  getEventBanners,
} from '@/pages/eventBanners/api/eventBanners'

const bannerKeys = {
  all: ['admin', 'eventBanners'] as const,
  list: (page: number) => [...bannerKeys.all, page, 20] as const,
}
export const useEventBanners = (page: number) =>
  useQuery({
    queryKey: bannerKeys.list(page),
    queryFn: () => getEventBanners(page),
    staleTime: 0,
  })

export const useChangeEventBanner = () => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: changeEventBanner,
    // 다른 운영자가 활성 구성을 바꿔 순서 저장이 거절된 경우에도 다시 읽는다.
    onSettled: () => client.invalidateQueries({ queryKey: bannerKeys.all }),
  })
}
