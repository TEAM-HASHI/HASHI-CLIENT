import { useQuery } from '@tanstack/react-query'
import { getNotificationUnread } from '@/features/notification/api/getNotificationUnread'
import { notificationQueryKeys } from '@/features/notification/queries/notificationQueryKeys'
import { useNotificationSession } from '@/features/notification/queries/useNotificationSession'

export const useNotificationUnreadQuery = () => {
  const { version, isAuthenticated } = useNotificationSession()
  const query = useQuery({
    queryKey: notificationQueryKeys.unread(version),
    queryFn: ({ signal }) => getNotificationUnread(signal),
    enabled: isAuthenticated,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    staleTime: 0,
    throwOnError: false,
  })
  return { hasUnread: isAuthenticated && query.data?.hasUnread === true }
}
