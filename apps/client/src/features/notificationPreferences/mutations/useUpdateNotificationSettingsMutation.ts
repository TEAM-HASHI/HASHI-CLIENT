import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { updateNotificationSettings } from '@/features/notificationPreferences/api/updateNotificationSettings'
import type { NotificationSettingsTypes } from '@/features/notificationPreferences/api/notificationSettingsTypes'
import { notificationPreferencesQueryKeys } from '@/features/notificationPreferences/queries/notificationPreferencesQueryKeys'

export const useUpdateNotificationSettingsMutation = () => {
  const client = useQueryClient()
  const writes = useIsMutating({
    mutationKey: notificationPreferencesQueryKeys.writes(),
  })
  const mutation = useMutation({
    mutationKey: notificationPreferencesQueryKeys.writes(),
    scope: { id: 'notification-preferences' },
    mutationFn: async ({
      installationId,
      settings,
    }: {
      installationId: string
      settings: NotificationSettingsTypes
    }) => {
      await client.cancelQueries({
        queryKey: notificationPreferencesQueryKeys.settings(installationId),
        exact: true,
      })
      return updateNotificationSettings(installationId, settings)
    },
    retry: false,
    onSuccess: async (settings, { installationId }) => {
      const queryKey = notificationPreferencesQueryKeys.settings(installationId)
      await client.cancelQueries({ queryKey, exact: true })
      client.setQueryData(queryKey, settings)
    },
    onError: () => {
      /* Callers retain the previous value and render a retry action. */
    },
  })
  return { ...mutation, isPending: mutation.isPending || writes > 0 }
}
