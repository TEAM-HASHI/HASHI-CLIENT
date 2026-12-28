import { useQuery } from '@tanstack/react-query'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { getEventBanners } from '@/pages/mypage/api/getEventBanners'

const eventBannerKeys = {
  list: () => ['eventBanners', getAuthSessionVersion()] as const,
}
export const useEventBanners = () =>
  useQuery({
    queryKey: eventBannerKeys.list(),
    queryFn: getEventBanners,
    throwOnError: false,
    staleTime: 0,
  })
