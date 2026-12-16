import {
  APPLE_LOGIN_ACTION,
  type AppAppleLoginFailureReason,
} from '@hashi/mobile-webview-protocol/auth'
import { showToast } from '@hashi/hds-ui'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { requestAppWebViewSession } from '@/features/auth/api/appWebViewSession'
import { getInternalRedirectPath } from '@/features/auth/utils/authRedirect'
import { supportsAppAppleOnboarding } from '@/shared/auth/appAuthChannel'
import {
  setOnboardingSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'

let isAppLoginPending = false

const appleFailureMessage: Record<AppAppleLoginFailureReason, string> = {
  'invalid-code': 'Apple 인증을 완료하지 못했어요. 다시 로그인해주세요.',
  'apple-rejected':
    'Apple 인증이 만료되었거나 실패했어요. Apple로 다시 로그인해주세요.',
  'app-session-rejected':
    '앱 로그인 세션을 만들지 못했어요. 다시 로그인해주세요.',
  'route-unavailable': '이 환경에서는 Apple 로그인이 아직 준비되지 않았어요.',
  'device-limit':
    '로그인 가능한 기기 수를 초과했어요. 다른 기기에서 로그아웃한 뒤 다시 시도해주세요.',
  'apple-server-error':
    'Apple 인증 서버에 일시적인 문제가 있어요. 잠시 후 다시 시도해주세요.',
  'service-unavailable':
    '지금은 Apple 로그인을 사용할 수 없어요. 잠시 후 다시 시도해주세요.',
  timeout: 'Apple 로그인 요청 시간이 초과됐어요. 다시 로그인해주세요.',
}

export const useAppLogin = () => {
  const navigate = useNavigate()
  return useCallback(
    (action: 'login' | typeof APPLE_LOGIN_ACTION, redirectTo?: string) => {
      if (isAppLoginPending) return
      isAppLoginPending = true
      void requestAppWebViewSession(action)
        .then((session) => {
          if (session.status === 'apple-error') {
            showToast({ children: appleFailureMessage[session.reason] })
          } else if (session.status === 'unregistered') {
            if (action === APPLE_LOGIN_ACTION) {
              if (!supportsAppAppleOnboarding()) {
                showToast({
                  children:
                    'Apple 계정으로 가입하려면 앱을 최신 버전으로 업데이트해주세요.',
                })
                return
              }
              setOnboardingSession('apple')
              navigate(ROUTES.profileNew)
            } else {
              showToast({
                children: '웹에서 회원가입을 완료한 뒤 다시 로그인해주세요.',
              })
            }
          } else if (session.status === 'authenticated') {
            startAuthenticatedSession(
              session.accessToken,
              session.subjectId ?? undefined,
              session.review,
            )
            const target = getInternalRedirectPath(
              redirectTo ?? ROUTES.home,
              window.location.origin,
            )
            if (target) navigate(target, { replace: true })
          }
        })
        .catch(() => {
          showToast({
            children: '앱 로그인을 완료하지 못했어요. 다시 시도해주세요.',
          })
        })
        .finally(() => {
          isAppLoginPending = false
        })
    },
    [navigate],
  )
}
