import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { NOTIFICATION_STATE_EVENT } from '@hashi/mobile-webview-protocol/notifications'
import {
  hasNativeNotifications,
  requestNotificationDevice,
} from '@/shared/notifications/nativeNotifications'
import { notificationPreferencesQueryKeys } from '@/features/notificationPreferences/queries/notificationPreferencesQueryKeys'

export const useNotificationDeviceQuery = (enabled = true) => {
  const query = useQuery({
    queryKey: notificationPreferencesQueryKeys.device(),
    queryFn: () => requestNotificationDevice(),
    enabled: enabled && hasNativeNotifications(),
    staleTime: 0,
    retry: false,
    throwOnError: false,
  })
  const { refetch } = query
  useEffect(() => {
    if (!enabled || !hasNativeNotifications()) return
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refetch()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', handleVisibility)
    const handleNativeResume = () => {
      void refetch()
    }
    window.addEventListener(NOTIFICATION_STATE_EVENT, handleNativeResume)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', handleVisibility)
      window.removeEventListener(NOTIFICATION_STATE_EVENT, handleNativeResume)
    }
  }, [enabled, refetch])
  return query
}
