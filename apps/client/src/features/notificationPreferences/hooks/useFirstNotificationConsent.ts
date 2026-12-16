import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNotificationDeviceQuery } from '@/features/notificationPreferences/queries/useNotificationDeviceQuery'
import { useNotificationSettingsQuery } from '@/features/notificationPreferences/queries/useNotificationSettingsQuery'
import { useUpdateNotificationSettingsMutation } from '@/features/notificationPreferences/mutations/useUpdateNotificationSettingsMutation'
import { notificationPreferencesQueryKeys } from '@/features/notificationPreferences/queries/notificationPreferencesQueryKeys'
import type { NotificationPermissionResult } from '@/features/notificationPreferences/components/NotificationConsentResult'
import type { NotificationSettingsTypes } from '@/features/notificationPreferences/api/notificationSettingsTypes'
import { useReviewAuthSession } from '@/shared/auth/useReviewAuthSession'
import {
  hasNativeNotificationConsent,
  requestNotificationDevice,
} from '@/shared/notifications/nativeNotifications'

export const useFirstNotificationConsent = (enabled = true) => {
  const review = useReviewAuthSession()
  const supported = enabled && !review && hasNativeNotificationConsent()
  const device = useNotificationDeviceQuery(supported)
  const open = supported && device.data?.consentCompleted === false
  const settings = useNotificationSettingsQuery(
    open && device.data?.registered ? device.data.installationId : null,
  )
  const update = useUpdateNotificationSettingsMutation()
  const client = useQueryClient()
  // Remember attempted writes too: a failed response may still have reached the server.
  const attemptedConsentInstallation = useRef<string | null>(null)
  const busy = useRef(false)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const checkActive = () => {
    if (!active.current) throw new Error('Notification consent screen closed')
  }
  const [result, setResult] = useState<{
    permission: NotificationPermissionResult
    now: number
  } | null>(null)
  const selection = useMutation({
    mutationFn: async (marketingConsent: boolean | null) => {
      if (!device.data) throw new Error('Notification installation unavailable')
      let permission: NotificationPermissionResult = 'denied'
      const restoresDeclinedConsent =
        marketingConsent === null &&
        attemptedConsentInstallation.current === device.data.installationId
      if (marketingConsent !== null || restoresDeclinedConsent) {
        const currentSettings = client.getQueryData<NotificationSettingsTypes>(
          notificationPreferencesQueryKeys.settings(device.data.installationId),
        )
        if (!currentSettings || !device.data.registered)
          throw new Error('Notification settings unavailable')
        attemptedConsentInstallation.current = device.data.installationId
        await update.mutateAsync({
          installationId: device.data.installationId,
          settings: {
            ...currentSettings,
            marketingConsent: marketingConsent ?? false,
          },
        })
        checkActive()
        if (marketingConsent !== null) {
          const state = await requestNotificationDevice('request-permission')
          permission =
            state.permission === 'undetermined' ? 'dismissed' : state.permission
        }
      }
      checkActive()
      const completed = await requestNotificationDevice('complete-consent')
      if (completed.consentCompleted !== true)
        throw new Error('Notification consent not completed')
      await client.cancelQueries({
        queryKey: notificationPreferencesQueryKeys.device(),
        exact: true,
      })
      client.setQueryData(notificationPreferencesQueryKeys.device(), completed)
      return { permission, now: Date.now() }
    },
    retry: false,
    onError: () => {
      /* Keep the selection dialog open and retry explicitly. */
    },
  })
  const choose = async (marketingConsent: boolean | null) => {
    if (busy.current) return
    if (
      (marketingConsent !== null ||
        attemptedConsentInstallation.current === device.data?.installationId) &&
      client.isMutating({
        mutationKey: notificationPreferencesQueryKeys.writes(),
      }) > 0
    )
      return
    busy.current = true
    try {
      const nextResult = await selection.mutateAsync(marketingConsent)
      if (active.current) setResult(nextResult)
    } catch {
      /* Selection is retained in the open dialog. */
    } finally {
      busy.current = false
    }
  }
  return {
    open,
    blocking: supported && (device.isLoading || open || result !== null),
    pending: selection.isPending,
    acceptDisabled:
      update.isPending || !settings.data || !device.data?.registered,
    errorMessage: selection.isError
      ? '알림 설정을 저장하지 못했어요. 다시 시도해주세요.'
      : settings.isError || (open && device.data && !device.data.registered)
        ? '알림 설정을 불러오지 못했어요.'
        : undefined,
    loadError: supported && device.isError && !open,
    retryLoad: () => {
      if (!device.data?.registered || device.isError) void device.refetch()
      else void settings.refetch()
    },
    onAccept: (marketingConsent: boolean) => {
      void choose(marketingConsent)
    },
    onDecline: () => {
      void choose(null)
    },
    result,
    onCloseResult: useCallback(() => setResult(null), []),
  }
}
