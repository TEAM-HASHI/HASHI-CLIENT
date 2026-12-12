import { useCallback } from 'react'
import { useAppLogin } from '@/features/auth/hooks/useAppLogin'
import { isHashiApp } from '@/shared/auth/appAuthChannel'
import {
  buildKakaoAuthorizeUrl,
  createKakaoOAuthState,
  saveKakaoOAuthState,
} from '@/features/auth/utils/kakaoOAuth'
import { navigateToExternalUrl } from '@/features/auth/utils/externalNavigation'

export const useKakaoOAuthStart = () => {
  const startAppLogin = useAppLogin()
  const startKakaoOAuth = useCallback(
    (redirectTo?: string) => {
      if (isHashiApp()) {
        startAppLogin('login', redirectTo)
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
    [startAppLogin],
  )

  return {
    startKakaoOAuth,
  }
}
