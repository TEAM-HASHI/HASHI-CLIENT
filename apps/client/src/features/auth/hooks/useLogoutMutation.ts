import { useMutation, useQueryClient } from '@tanstack/react-query'
import { showToast } from '@hashi/hds-ui'

import { requestLogout } from '@/features/auth/api/logout'
import { isHashiApp, requestAppAuth } from '@/shared/auth/appAuthChannel'
import {
  clearAuthSession,
  getAuthSessionStatus,
  getAuthSessionVersion,
} from '@/shared/auth/authSession'

export const useLogoutMutation = (onLoggedOut: () => void) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      if (!isHashiApp()) return requestLogout()
      const result = await requestAppAuth('logout')
      if (
        result.status !== 'signed-out' &&
        result.status !== 'logout-unconfirmed'
      ) {
        throw new Error('Invalid app logout reply')
      }
      if (result.status === 'logout-unconfirmed') {
        showToast({
          children: '앱 또는 서버의 로그아웃 완료 여부를 확인하지 못했어요.',
        })
      }
    },
    onMutate: () => getAuthSessionVersion(),
    onSuccess: (_data, _variables, sessionVersion) => {
      if (
        getAuthSessionVersion() !== sessionVersion &&
        getAuthSessionStatus() !== 'unauthenticated'
      ) {
        return
      }
      queryClient.clear()
      clearAuthSession()
      onLoggedOut()
    },
  })
}
