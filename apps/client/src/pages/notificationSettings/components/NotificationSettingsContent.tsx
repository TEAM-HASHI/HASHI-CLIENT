import { Button } from '@hashi/hds-ui'
import { useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  NotificationPreferencesControls,
  type NotificationPreferences,
} from '@/features/notificationPreferences/components/NotificationPreferencesControls'
import { useNotificationDeviceQuery } from '@/features/notificationPreferences/queries/useNotificationDeviceQuery'
import { useNotificationSettingsQuery } from '@/features/notificationPreferences/queries/useNotificationSettingsQuery'
import { useUpdateNotificationSettingsMutation } from '@/features/notificationPreferences/mutations/useUpdateNotificationSettingsMutation'
import { notificationPreferencesQueryKeys } from '@/features/notificationPreferences/queries/notificationPreferencesQueryKeys'
import {
  hasNativeNotifications,
  requestNotificationDevice,
} from '@/shared/notifications/nativeNotifications'

export const NotificationSettingsContent = () => {
  const device = useNotificationDeviceQuery()
  const settings = useNotificationSettingsQuery(
    device.data?.registered ? device.data.installationId : null,
  )
  const update = useUpdateNotificationSettingsMutation()
  const client = useQueryClient()
  const canRequestPermission = device.data?.canAskAgain === true
  const permission = useMutation({
    mutationFn: (action: 'request-permission' | 'open-settings') =>
      requestNotificationDevice(action),
    onSuccess: async (state) => {
      await client.cancelQueries({
        queryKey: notificationPreferencesQueryKeys.device(),
        exact: true,
      })
      client.setQueryData(notificationPreferencesQueryKeys.device(), state)
    },
    onError: () => {
      /* Show the inline retry guidance. */
    },
    retry: false,
  })
  const busy = useRef(false)
  const handleChange = async (next: NotificationPreferences) => {
    if (busy.current || update.isPending || !device.data) return
    busy.current = true
    try {
      await update.mutateAsync({
        installationId: device.data.installationId,
        settings: {
          pushEnabled: next.allNotifications,
          marketingConsent: next.marketingConsent,
        },
      })
    } catch {
      /* Keep server-confirmed switches visible. */
    } finally {
      busy.current = false
    }
  }
  if (!hasNativeNotifications())
    return <p role="status">알림 설정은 Hashi 앱에서 변경할 수 있어요.</p>
  if (
    device.isError ||
    (device.data && !device.data.registered) ||
    settings.isError
  )
    return (
      <div role="alert">
        <p>알림 설정을 불러오지 못했어요.</p>
        <Button
          size="sm"
          onClick={() => {
            if (device.isError || !device.data?.registered)
              void device.refetch()
            else void settings.refetch()
          }}
        >
          다시 불러오기
        </Button>
      </div>
    )
  if (!settings.data || !device.data)
    return <p role="status">알림 설정을 불러오고 있어요.</p>
  return (
    <>
      <NotificationPreferencesControls
        value={{
          allNotifications: settings.data.pushEnabled,
          marketingConsent: settings.data.marketingConsent,
        }}
        onChange={(next) => {
          void handleChange(next)
        }}
        disabled={update.isPending}
      />
      {update.isError && (
        <div role="alert">
          <p>알림 설정을 저장하지 못했어요. 다시 시도해주세요.</p>
          <Button
            size="sm"
            onClick={() => {
              if (update.variables)
                void handleChange({
                  allNotifications: update.variables.settings.pushEnabled,
                  marketingConsent: update.variables.settings.marketingConsent,
                })
            }}
          >
            다시 저장
          </Button>
        </div>
      )}
      {device.data.permission !== 'granted' && (
        <div className="mt-4">
          <p className="typo-body-5">휴대폰 알림이 꺼져 있어요.</p>
          <Button
            size="sm"
            variant="neutral"
            disabled={permission.isPending}
            onClick={() => {
              permission.mutate(
                canRequestPermission ? 'request-permission' : 'open-settings',
              )
            }}
          >
            {canRequestPermission
              ? '휴대폰 알림 허용'
              : '휴대폰 알림 설정 열기'}
          </Button>
          {permission.isError && (
            <p role="alert" className="typo-body-5 mt-2">
              {permission.variables === 'request-permission'
                ? '알림 권한을 요청하지 못했어요. 다시 시도해주세요.'
                : '휴대폰 설정을 열지 못했어요. 다시 시도해주세요.'}
            </p>
          )}
        </div>
      )}
    </>
  )
}
