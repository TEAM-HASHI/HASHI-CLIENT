import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ROUTES } from '@/app/router/path'
import { useNotificationSession } from '@/features/notification/queries/useNotificationSession'
import { notificationQueryKeys } from '@/features/notification/queries/notificationQueryKeys'
import { noticeQueryKeys } from '@/features/notice/noticeQueryKeys'
import { connectNativePush } from '@/shared/notifications/nativePush'
import { getAuthSessionVersion } from '@/shared/auth/authSession'

/** AuthSessionRestoreGate 안에서 준비된 문서만 네이티브 수신과 클릭을 소비한다. */
export const NativePushListener = () => {
  const { version, isAuthenticated } = useNotificationSession()
  const client = useQueryClient()
  const navigate = useNavigate()
  const lastOpen = useRef<{ version: number; id: string } | null>(null)
  useEffect(
    () =>
      connectNativePush((event) => {
        if (getAuthSessionVersion() !== version) return
        if (event.kind === 'received') {
          if (event.scope === 'notice')
            void client.invalidateQueries({
              queryKey: noticeQueryKeys.session(version),
              refetchType: 'active',
            })
          else if (isAuthenticated)
            void client.invalidateQueries({
              queryKey: notificationQueryKeys.session(version),
              refetchType: 'active',
            })
          return
        }
        if (
          lastOpen.current?.version === version &&
          lastOpen.current.id === event.deliveryId
        )
          return
        lastOpen.current = { version, id: event.deliveryId }
        const serviceNotice = event.target.type === 'SERVICE_NOTICE'
        void navigate(
          serviceNotice
            ? `${ROUTES.notifications}?tab=notice&notice=${event.target.targetId}`
            : ROUTES.notifications,
          {
            state:
              isAuthenticated || serviceNotice
                ? { nativePush: event, nativePushSessionVersion: version }
                : null,
          },
        )
      }),
    [client, isAuthenticated, navigate, version],
  )
  return null
}
