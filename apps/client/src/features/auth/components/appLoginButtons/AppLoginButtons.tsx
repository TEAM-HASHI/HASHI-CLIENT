import { APPLE_LOGIN_ACTION } from '@hashi/mobile-webview-protocol/auth'
import { useLocation } from 'react-router-dom'

import { useAppLogin } from '@/features/auth/hooks/useAppLogin'
import { getPathFromLocation } from '@/features/auth/utils/authRedirect'
import { AppleLoginButton } from '@/shared/components/appleLoginButton'
import { KakaoStartButton } from '@/shared/components/kakaoStartButton'

type AppLoginButtonsProps = {
  onKakaoPress: () => void
  appleRedirectTo?: string
  onBeforeAppleLogin?: () => void
}

export const AppLoginButtons = ({
  onKakaoPress,
  appleRedirectTo,
  onBeforeAppleLogin,
}: AppLoginButtonsProps) => {
  const location = useLocation()
  const startAppLogin = useAppLogin()

  return (
    <div className="flex w-full max-w-73 flex-col gap-3">
      <KakaoStartButton appearance="provider" onPress={onKakaoPress}>
        카카오로 로그인
      </KakaoStartButton>
      <AppleLoginButton
        onPress={() => {
          onBeforeAppleLogin?.()
          startAppLogin(
            APPLE_LOGIN_ACTION,
            appleRedirectTo ?? getPathFromLocation(location),
          )
        }}
      />
    </div>
  )
}
