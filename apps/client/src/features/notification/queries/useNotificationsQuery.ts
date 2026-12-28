import { useInfiniteQuery } from '@tanstack/react-query'
import { getNotifications } from '@/features/notification/api/getNotifications'
import { notificationQueryKeys } from '@/features/notification/queries/notificationQueryKeys'
import { useNotificationSession } from '@/features/notification/queries/useNotificationSession'

export const useNotificationsQuery = (enabled: boolean) => {
  const { version, isAuthenticated } = useNotificationSession()
  return useInfiniteQuery({
    queryKey: notificationQueryKeys.list(version),
    queryFn: ({ pageParam, signal }) => getNotifications(pageParam, signal),
    initialPageParam: null as number | null,
    enabled: enabled && isAuthenticated,
    throwOnError: false,
    getNextPageParam: (last, _pages, _param, params) =>
      last.hasNext && !params.includes(last.nextCursor)
        ? (last.nextCursor ?? undefined)
        : undefined,
  })
}
