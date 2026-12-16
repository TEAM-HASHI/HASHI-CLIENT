import { APPLE_ONBOARDING_REQUEST } from '@hashi/mobile-webview-protocol/auth'

import { getAuthMe } from '@/features/auth/api/getAuthMe'
import { requestSuccessResponse } from '@/shared/api/request'
import { requestTokenReissue } from '@/shared/api/requestTokenReissue'
import { requestAppAuth } from '@/shared/auth/appAuthChannel'
import { getAuthSessionVersion } from '@/shared/auth/authSession'

let queue: Promise<unknown> = Promise.resolve()

export const requestAppWebViewSession = (
  ...call: Exclude<Parameters<typeof requestAppAuth>, ['logout']>
) => {
  const version = getAuthSessionVersion()
  const isCurrent = () => getAuthSessionVersion() === version
  const result = queue.then(async () => {
    if (!isCurrent()) return { status: 'signed-out' } as const
    const reply = await requestAppAuth(...call)
    if (!isCurrent()) return { status: 'signed-out' } as const
    type ExchangeProof = Extract<typeof reply, { status: 'exchange' }>
    const exchange = async (proof: ExchangeProof) => {
      await requestSuccessResponse('api/v1/auth/webview/exchange', {
        method: 'post',
        credentials: 'include',
        json: { code: proof.code, codeVerifier: proof.codeVerifier },
      })
      if (!isCurrent()) return { status: 'signed-out' } as const
      const { accessToken } = await requestTokenReissue()
      const { role, subjectId } = await getAuthMe(accessToken)
      if (!isCurrent()) return { status: 'signed-out' } as const
      if (role !== 'USER') throw new Error('Invalid WebView session')
      return {
        status: 'authenticated',
        accessToken,
        subjectId,
        ...(proof.review && { review: true }),
      } as const
    }
    const recoverSignupExchange = async (error: unknown) => {
      if (!isCurrent()) return { status: 'signed-out' } as const
      // Signup already completed. Get a new exchange code without posting signup again.
      const restored = await requestAppAuth('restore')
      if (!isCurrent()) return { status: 'signed-out' } as const
      if (restored.status !== 'exchange') throw error
      return exchange(restored)
    }
    if (reply.status === 'apple-onboarding-completed') {
      return recoverSignupExchange(
        new Error('Apple signup session could not be restored'),
      )
    }
    if (reply.status !== 'exchange') return reply
    try {
      return await exchange(reply)
    } catch (error) {
      if (
        call[0] !== APPLE_ONBOARDING_REQUEST ||
        call[1].request.operation !== 'complete'
      )
        throw error
      return recoverSignupExchange(error)
    }
  })
  queue = result.catch(() => undefined)
  return result
}
