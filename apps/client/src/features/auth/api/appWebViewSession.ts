import type { APPLE_LOGIN_ACTION } from '@hashi/mobile-webview-protocol/auth'

import { getAuthMe } from '@/features/auth/api/getAuthMe'
import { requestSuccessResponse } from '@/shared/api/request'
import { requestTokenReissue } from '@/shared/api/requestTokenReissue'
import { requestAppAuth } from '@/shared/auth/appAuthChannel'
import { getAuthSessionVersion } from '@/shared/auth/authSession'

let queue: Promise<unknown> = Promise.resolve()

export const requestAppWebViewSession = (
  action: 'login' | 'restore' | typeof APPLE_LOGIN_ACTION,
) => {
  const version = getAuthSessionVersion()
  const isCurrent = () => getAuthSessionVersion() === version
  const result = queue.then(async () => {
    if (!isCurrent()) return { status: 'signed-out' } as const
    const reply = await requestAppAuth(action)
    if (reply.status !== 'exchange') return reply
    if (!isCurrent()) return { status: 'signed-out' } as const
    await requestSuccessResponse('api/v1/auth/webview/exchange', {
      method: 'post',
      credentials: 'include',
      json: { code: reply.code, codeVerifier: reply.codeVerifier },
    })
    if (!isCurrent()) return { status: 'signed-out' } as const
    const { accessToken } = await requestTokenReissue()
    const { role, subjectId } = await getAuthMe(accessToken)
    if (!isCurrent()) return { status: 'signed-out' } as const
    if (role !== 'USER') throw new Error('Invalid WebView session')
    return { status: 'authenticated', accessToken, subjectId } as const
  })
  queue = result.catch(() => undefined)
  return result
}
