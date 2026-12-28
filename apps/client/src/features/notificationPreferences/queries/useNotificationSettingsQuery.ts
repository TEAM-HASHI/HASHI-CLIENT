import { useQuery } from '@tanstack/react-query'
import { getNotificationSettings } from '@/features/notificationPreferences/api/getNotificationSettings'
import { notificationPreferencesQueryKeys } from '@/features/notificationPreferences/queries/notificationPreferencesQueryKeys'

export const useNotificationSettingsQuery = (installationId: string | null) =>
  useQuery({
    queryKey: notificationPreferencesQueryKeys.settings(installationId),
    queryFn: ({ signal }) => {
      if (!installationId)
        throw new Error('Notification installation unavailable')
      return getNotificationSettings(installationId, signal)
    },
    enabled: installationId !== null,
    staleTime: 0,
    throwOnError: false,
  })
