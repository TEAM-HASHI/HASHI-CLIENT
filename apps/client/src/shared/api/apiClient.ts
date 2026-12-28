import ky, { type Options } from 'ky'

import { API_TIMEOUT } from '@/shared/api/apiTimeout'
import { isHashiApp } from '@/shared/auth/appAuthChannel'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

if (!API_BASE_URL) {
  throw new Error('VITE_API_BASE_URL 환경 변수가 필요합니다.')
}

const directApiClient = ky.create({
  baseUrl: API_BASE_URL,
  timeout: API_TIMEOUT,
  retry: 0,
  throwHttpErrors: false,
})

// Keep cookie issuance and reads on the same host without routing unrelated QA APIs.
const qaSessionPaths = new Set([
  'api/v1/auth/kakao/login',
  'api/v1/auth/me',
  'api/v1/auth/reissue',
  'api/v1/auth/logout',
  'api/v1/users/availability',
  'api/v1/users/onboarding',
  'api/v1/uploads/presigned-urls',
])

const getQaSessionProxyOrigin = (path: string) => {
  const origin = import.meta.env.VITE_QA_SESSION_PROXY_ORIGIN
  if (
    !origin ||
    typeof window === 'undefined' ||
    window.location.origin !== origin ||
    isHashiApp() ||
    (!qaSessionPaths.has(path) && !path.startsWith('api/v1/users/onboarding/'))
  ) {
    return undefined
  }

  const userAgent = window.navigator.userAgent
  return /\biPhone\b/.test(userAgent) &&
    /\bVersion\/\d.*\bSafari\//.test(userAgent) &&
    !/\b(?:CriOS|FxiOS|EdgiOS|OPiOS|KAKAOTALK|NAVER)\b/i.test(userAgent)
    ? origin
    : undefined
}

export const apiClient = (path: string, options?: Options) => {
  const origin = getQaSessionProxyOrigin(path)
  return origin
    ? directApiClient(path, { ...options, baseUrl: origin })
    : directApiClient(path, options)
}
