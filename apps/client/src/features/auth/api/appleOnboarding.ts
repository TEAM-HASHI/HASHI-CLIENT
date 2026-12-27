import {
  APPLE_ONBOARDING_REQUEST,
  appleOnboardingEndpoints,
  type AppleOnboardingRequest,
  type AppleOnboardingResponse,
} from '@hashi/mobile-webview-protocol/auth'
import { showToast } from '@hashi/hds-ui'

import { requestAppWebViewSession } from '@/features/auth/api/appWebViewSession'
import { ApiError, HttpStatusError } from '@/shared/api/apiError'
import { request } from '@/shared/api/request'
import { isErrorResponse, isSuccessResponse } from '@/shared/api/types'
import { requestAppAuth } from '@/shared/auth/appAuthChannel'
import {
  clearAuthSession,
  getAuthSessionStatus,
  getAuthSessionVersion,
  hasAppleOnboardingSession,
} from '@/shared/auth/authSession'

type OnboardingReply = Awaited<ReturnType<typeof requestAppAuth>>
type PreparationOperation = Exclude<
  AppleOnboardingRequest['operation'],
  'complete'
>

export const notifyAppleOnboardingExpired = () =>
  showToast({
    children: '가입 인증이 만료됐어요. Apple로 다시 로그인해주세요.',
  })

const assertActiveReply = (
  reply: OnboardingReply | { status: 'authenticated' },
  version: number,
) => {
  if (
    version !== getAuthSessionVersion() ||
    !hasAppleOnboardingSession() ||
    reply.status === 'cancelled'
  ) {
    throw new DOMException('Onboarding session changed', 'AbortError')
  }
  if (
    reply.status === 'signed-out' ||
    reply.status === 'apple-onboarding-expired' ||
    (reply.status === 'onboarding-response' && reply.httpStatus === 401)
  ) {
    clearAuthSession()
    notifyAppleOnboardingExpired()
    throw new HttpStatusError(401)
  }
}

const readOnboardingResponse = <TData>({
  httpStatus,
  body,
}: AppleOnboardingResponse) => {
  if (isErrorResponse(body)) throw new ApiError(body, httpStatus)
  if (httpStatus < 200 || httpStatus >= 300)
    throw new HttpStatusError(httpStatus)
  if (!isSuccessResponse<TData>(body))
    throw new Error('Invalid Apple onboarding response')
  return body.data
}

export const requestOnboardingPreparation = async <TData>(
  operation: PreparationOperation,
  body: Record<string, unknown>,
  signal?: AbortSignal,
) => {
  if (!hasAppleOnboardingSession()) {
    return request<TData>(appleOnboardingEndpoints[operation], {
      method: 'post',
      credentials: 'include',
      ...(operation === 'availability' &&
      getAuthSessionStatus() === 'onboarding'
        ? { skipTokenReissue: true }
        : {}),
      json: body,
      ...(signal ? { signal } : {}),
    })
  }
  const version = getAuthSessionVersion()
  signal?.throwIfAborted()
  const reply = await requestAppAuth(APPLE_ONBOARDING_REQUEST, {
    request: { operation, body },
    signal,
  })
  signal?.throwIfAborted()
  assertActiveReply(reply, version)
  if (reply.status !== 'onboarding-response')
    throw new Error('Invalid Apple onboarding response')
  return readOnboardingResponse<TData>(reply)
}

export const completeAppleOnboarding = async (
  body: Record<string, unknown>,
) => {
  const version = getAuthSessionVersion()
  const reply = await requestAppWebViewSession(APPLE_ONBOARDING_REQUEST, {
    request: { operation: 'complete', body },
  })
  assertActiveReply(reply, version)
  if (reply.status === 'authenticated' && typeof reply.subjectId === 'number') {
    return { userId: reply.subjectId, accessToken: reply.accessToken }
  }
  if (reply.status === 'onboarding-response') readOnboardingResponse(reply)
  throw new Error('Invalid Apple onboarding completion response')
}
