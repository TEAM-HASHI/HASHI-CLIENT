import {
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query'
import { readNotification } from '@/features/notification/api/readNotification'
import { notificationQueryKeys } from '@/features/notification/queries/notificationQueryKeys'
import type { NotificationListData } from '@/features/notification/types'
import {
  getAuthSessionStatus,
  getAuthSessionVersion,
} from '@/shared/auth/authSession'
import { checkIsNotFoundError } from '@/shared/api/apiError'

export const useReadNotification = () => {
  const client = useQueryClient()
  const synchronize = async (id: number, version: number, remove: boolean) => {
    if (getAuthSessionVersion() !== version) return
    await client.cancelQueries({
      queryKey: notificationQueryKeys.session(version),
    })
    if (getAuthSessionVersion() !== version) return
    client.setQueryData<InfiniteData<NotificationListData>>(
      notificationQueryKeys.list(version),
      (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((page) => ({
                ...page,
                notifications: remove
                  ? page.notifications.filter((n) => n.notificationId !== id)
                  : page.notifications.map((n) =>
                      n.notificationId === id ? { ...n, read: true } : n,
                    ),
              })),
            }
          : undefined,
    )
    void client.invalidateQueries({
      queryKey: notificationQueryKeys.list(version),
      exact: true,
      refetchType: 'none',
    })
    void client.invalidateQueries({
      queryKey: notificationQueryKeys.unread(version),
      exact: true,
      refetchType: 'all',
    })
  }
  return useMutation({
    mutationFn: ({ id, version }: { id: number; version: number }) => {
      if (
        getAuthSessionVersion() !== version ||
        getAuthSessionStatus() !== 'authenticated'
      )
        throw new Error('Notification session changed')
      return readNotification(id)
    },
    onSuccess: (_data, { id, version }) => synchronize(id, version, false),
    // The selecting page owns the retry/toast; missing notifications are pruned safely.
    onError: (error, { id, version }) =>
      checkIsNotFoundError(error) ? synchronize(id, version, true) : undefined,
    retry: false,
  })
}
