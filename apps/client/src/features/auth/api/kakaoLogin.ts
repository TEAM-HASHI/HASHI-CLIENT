import type { components } from '@/shared/api/generated/openapi'
import { ApiError, HttpStatusError } from '@/shared/api/apiError'
import { requestApiJson } from '@/shared/api/requestApiJson'
import { isErrorResponse, isSuccessResponse } from '@/shared/api/types'
import { extractBearerToken } from '@/shared/api/extractBearerToken'

type KakaoLoginRequest = components['schemas']['KakaoLoginRequest']
type KakaoLoginData = components['schemas']['KakaoLoginResponse']

export interface KakaoLoginResult {
  registered: boolean
  accessToken?: string
}

const KAKAO_LOGIN_PATH = 'api/v1/auth/kakao/login'
const AUTHORIZATION_HEADER_MISSING_MESSAGE = 'Authorization header is missing.'

export const requestKakaoLogin = async (
  code: string,
): Promise<KakaoLoginResult> => {
  const requestBody: KakaoLoginRequest = { code }
  const { httpResponse, body: response } = await requestApiJson(
    KAKAO_LOGIN_PATH,
    {
      method: 'post',
      json: requestBody,
      credentials: 'include',
    },
  )
  if (isErrorResponse(response)) {
    throw new ApiError(response, httpResponse.status)
  }

  if (!httpResponse.ok) {
    throw new HttpStatusError(httpResponse.status)
  }

  const registered = isSuccessResponse<KakaoLoginData>(response)
    ? response.data?.registered
    : undefined

  if (typeof registered !== 'boolean') {
    throw new Error('Invalid API response')
  }

  if (!registered) {
    return {
      registered,
      accessToken: undefined,
    }
  }

  const accessToken = extractBearerToken(httpResponse.headers)

  if (!accessToken) {
    throw new Error(AUTHORIZATION_HEADER_MISSING_MESSAGE)
  }

  return {
    registered,
    accessToken,
  }
}
