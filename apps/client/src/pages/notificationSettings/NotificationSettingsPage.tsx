import { BackIcon } from '@hashi/hds-icons'
import { Header, IconButton } from '@hashi/hds-ui'
import { useState } from 'react'
import { NotificationSettingsContent } from '@/pages/notificationSettings/components/NotificationSettingsContent'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import {
  NotificationPreferencesControls,
  type NotificationPreferences,
} from '@/features/notificationPreferences/components/NotificationPreferencesControls'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { Empty } from '@/shared/components/empty'
import emptyIllustration from '@/shared/assets/images/mypage/recent-empty.svg'
import { isHashiApp } from '@/shared/auth/appAuthChannel'
import { cn } from '@/shared/utils'

export const NotificationSettingsPage = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const preview = import.meta.env.DEV ? params.get('previewPreferences') : null
  const hasPreview = ['on-on', 'off-on', 'off-off', 'on-off'].includes(
    preview ?? '',
  )
  const showBrowserNotice = !hasPreview && !isHashiApp()
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    () => {
      const preview = import.meta.env.DEV
        ? params.get('previewPreferences')
        : null
      return {
        allNotifications: preview !== 'off-on' && preview !== 'off-off',
        marketingConsent: preview === 'on-on' || preview === 'off-on',
      }
    },
  )
  return (
    <div
      className={cn(
        'app-mobile-fixed-header-content min-h-dvh bg-white pb-10',
        showBrowserNotice && 'flex flex-col',
      )}
    >
      <PageFixedArea>
        <div className="app-mobile-fixed-top z-fixed" data-page-scroll-top>
          <Header
            title="알림 설정"
            leftAction={
              <IconButton
                aria-label="뒤로가기"
                size="xs"
                onClick={() =>
                  window.history.state?.idx > 0
                    ? navigate(-1)
                    : navigate(ROUTES.home, { replace: true })
                }
              >
                <BackIcon className="size-6" />
              </IconButton>
            }
          />
        </div>
      </PageFixedArea>
      {showBrowserNotice ? (
        <Empty
          className="gap-6 px-5 py-5"
          image={emptyIllustration}
          title="알림 설정은 Hashi 앱에서 변경할 수 있어요."
          description="앱의 마이페이지에서 ‘서비스 알림’을 선택해 주세요."
        />
      ) : (
        <div className="px-5 pt-7.25">
          <h1 className="sr-only">알림 설정</h1>
          {hasPreview ? (
            <NotificationPreferencesControls
              value={preferences}
              onChange={setPreferences}
            />
          ) : (
            <NotificationSettingsContent />
          )}
          <section
            aria-labelledby="notification-settings-guide"
            className="mt-6"
          >
            <h2
              id="notification-settings-guide"
              className="typo-sub-header-3 leading-[normal] text-[#455257]"
            >
              알림 설정 안내
            </h2>
            <ul className="typo-body-7 text-cool-gray-500 mt-2.5 flex list-none flex-col gap-4 leading-[normal]">
              <li>
                • 전체 알림을 끄면 예약, 서비스 공지, 광고성 알림을 받을 수
                없어요.
              </li>
              <li>
                • 전체 알림을 꺼도 광고성 정보 수신 동의는 유지되며, 언제든
                변경할 수 있어요.
              </li>
              <li>
                • 휴대폰 알림이 꺼져 있으면 전체 알림을 켜도 알림을 받을 수
                없어요. 휴대폰 설정에서 Hashi 알림을 켜주세요.
              </li>
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
