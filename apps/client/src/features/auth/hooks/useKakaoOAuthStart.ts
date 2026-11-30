import { useCallback } from 'react'
import { showToast } from '@hashi/hds-ui'
import { useNavigate } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { requestAppWebViewSession } from '@/features/auth/api/appWebViewSession'
import { isHashiApp } from '@/shared/auth/appAuthChannel'
import { startAuthenticatedSession } from '@/shared/auth/authSession'
import {
  buildKakaoAuthorizeUrl,
  createKakaoOAuthState,
  saveKakaoOAuthState,
} from '@/features/auth/utils/kakaoOAuth'
import { navigateToExternalUrl } from '@/features/auth/utils/externalNavigation'

let isAppLoginPending = false

export const useKakaoOAuthStart = () => {
  const navigate = useNavigate()
  const startKakaoOAuth = useCallback(
    (redirectTo?: string) => {
      if (isHashiApp()) {
        if (isAppLoginPending) return
        isAppLoginPending = true
        void requestAppWebViewSession('login')
          .then((session) => {
            if (session.status === 'unregistered') {
              showToast({
                children: '웹에서 회원가입을 완료한 뒤 다시 로그인해주세요.',
              })
            } else if (session.status === 'authenticated') {
              startAuthenticatedSession(
                session.accessToken,
                session.subjectId ?? undefined,
              )
              const target = new URL(
                redirectTo ?? ROUTES.home,
                window.location.origin,
              )
              if (target.origin === window.location.origin) {
                navigate(`${target.pathname}${target.search}${target.hash}`, {
                  replace: true,
                })
              }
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
        return
      }
      const oauthState = createKakaoOAuthState(redirectTo)

      if (!saveKakaoOAuthState(oauthState)) {
        return
      }

      try {
        navigateToExternalUrl(buildKakaoAuthorizeUrl(oauthState.state))
      } catch (error) {
        console.error(error)
      }
    },
    [navigate],
  )

  return {
    startKakaoOAuth,
  }
}
