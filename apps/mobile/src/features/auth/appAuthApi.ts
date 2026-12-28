import {
  appleOnboardingEndpoints,
  type AppAppleLoginFailureReason,
  type AppleOnboardingRequest,
  type AppleOnboardingResponse,
} from '@hashi/mobile-webview-protocol/auth'

import { getHttpsUrl } from '../../shared/getHttpsUrl'
import {
  AppSessionExpired,
  AppSessionRestoreRejected,
  type AppTokens,
} from './appAuthSession'

const tokenValue = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0

const record = (value: unknown): Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Invalid app auth response')
  }
  return value as Record<string, unknown>
}

const tokens = (value: unknown): AppTokens => {
  const { accessToken, refreshToken } = record(value)
  if (!tokenValue(accessToken) || !tokenValue(refreshToken)) {
    throw new Error('Invalid app auth tokens')
  }
  return { accessToken, refreshToken }
}

const APPLE_LOGIN_PATH = 'app/apple/login'
const REVIEW_LOGIN_PATH = 'app/review/login'
const appleFailureByCode = new Map<string, AppAppleLoginFailureReason>([
  ['COMMON-400', 'invalid-code'],
  ['AUTH-013', 'apple-rejected'],
  ['AUTH-001', 'app-session-rejected'],
  ['COMMON-404', 'route-unavailable'],
  ['AUTH-011', 'device-limit'],
  ['AUTH-014', 'apple-server-error'],
  ['AUTH-012', 'service-unavailable'],
  ['AUTH-015', 'service-unavailable'],
])

export class AppAppleLoginError extends Error {
  constructor(readonly reason: AppAppleLoginFailureReason) {
    super('Apple app login failed')
  }
}

export class ReviewCredentialsRejected extends Error {}

export const createAppAuthApi = (apiUrl: string | undefined) => {
  const base = getHttpsUrl(apiUrl)

  const request = async (
    path: string,
    body?: object,
    access?: string,
    installationId?: string,
  ) => {
    if (!base) throw new Error('Missing HTTPS app API URL')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10_000)
    try {
      const response = await fetch(new URL(`/api/v1/auth/${path}`, base), {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(access ? { Authorization: `Bearer ${access}` } : {}),
          ...(installationId ? { 'X-Installation-Id': installationId } : {}),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
        credentials: 'omit',
        ...(path === 'me' || path === REVIEW_LOGIN_PATH
          ? { redirect: 'error' }
          : {}),
      })
      if (
        (response.status === 401 && !path.endsWith('/login')) ||
        (path === 'me' && response.status === 403)
      ) {
        throw new AppSessionExpired()
      }
      if (path === 'app/reissue' && [400, 403, 404].includes(response.status)) {
        throw new AppSessionRestoreRejected('Saved app session was rejected')
      }
      if (path === APPLE_LOGIN_PATH && !response.ok) {
        const body: unknown = await response.json().catch(() => null)
        const code =
          body && typeof body === 'object' && 'code' in body
            ? body.code
            : undefined
        const reason =
          typeof code === 'string' ? appleFailureByCode.get(code) : undefined
        if (reason) throw new AppAppleLoginError(reason)
        if (response.status === 404)
          throw new AppAppleLoginError('route-unavailable')
      }
      if (path === REVIEW_LOGIN_PATH && response.status === 401) {
        const failure: unknown = await response.json().catch(() => null)
        if (
          failure &&
          typeof failure === 'object' &&
          'code' in failure &&
          failure.code === 'AUTH-009'
        )
          throw new ReviewCredentialsRejected()
      }
      if (!response.ok) throw new Error('App auth request failed')
      const result = record(await response.json())
      if (result.success !== true) {
        throw new Error('App auth request failed')
      }
      return result.data
    } catch (error) {
      if (path === APPLE_LOGIN_PATH && controller.signal.aborted) {
        throw new AppAppleLoginError('timeout')
      }
      throw error
    } finally {
      clearTimeout(timeout)
    }
  }

  const login = async (path: string, credentials: object) => {
    const result = record(await request(path, credentials))
    if (result.registered === false) {
      const { onboardingToken } = result
      if (path !== APPLE_LOGIN_PATH) return { registered: false } as const
      if (
        typeof onboardingToken !== 'string' ||
        !onboardingToken.trim() ||
        onboardingToken.length > 4096
      )
        throw new AppAppleLoginError('app-session-rejected')
      return { registered: false, onboardingToken } as const
    }
    if (result.registered !== true) throw new Error('Invalid login result')
    return { registered: true, tokens: tokens(result.tokens) } as const
  }

  return {
    login: (kakaoAccessToken: string) =>
      login('app/kakao/login', { kakaoAccessToken }),
    async loginForReview(
      loginId: string,
      password: string,
    ): Promise<AppTokens> {
      const result = record(
        await request(REVIEW_LOGIN_PATH, { loginId, password }),
      )
      if (result.registered !== true)
        throw new Error('Invalid review login result')
      return tokens(result.tokens)
    },
    async loginWithApple(authorizationCode: string) {
      if (!authorizationCode.trim() || authorizationCode.length > 4096) {
        throw new AppAppleLoginError('invalid-code')
      }
      return login(APPLE_LOGIN_PATH, { authorizationCode })
    },
    async canRestoreAppleOnboarding(onboardingToken: string) {
      try {
        const { role } = record(await request('me', undefined, onboardingToken))
        if (role !== 'ONBOARDING') {
          throw new Error('Invalid Apple onboarding session response')
        }
        return true
      } catch (error) {
        if (error instanceof AppSessionExpired) return false
        throw error
      }
    },
    async requestOnboarding(
      { operation, body }: AppleOnboardingRequest,
      token: string,
      signal?: AbortSignal,
    ): Promise<
      AppleOnboardingResponse | { status: 'completed'; tokens: AppTokens }
    > {
      if (!base) throw new Error('Missing HTTPS app API URL')
      const controller = new AbortController()
      const cancel = () => controller.abort()
      if (signal?.aborted) cancel()
      signal?.addEventListener('abort', cancel, { once: true })
      const timeout = setTimeout(() => controller.abort(), 10_000)
      try {
        const response = await fetch(
          new URL(`/${appleOnboardingEndpoints[operation]}`, base),
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(body),
            credentials: 'omit',
            redirect: 'error',
            signal: controller.signal,
          },
        )
        const result: unknown = await response
          .json()
          .catch((error: unknown) => {
            if (response.ok) throw error
            return null
          })
        if (operation === 'complete' && response.ok) {
          const envelope = record(result)
          if (envelope.success !== true)
            throw new Error('Invalid onboarding response')
          return {
            status: 'completed',
            tokens: tokens(record(envelope.data).tokens),
          }
        }
        return {
          status: 'onboarding-response',
          httpStatus: response.status,
          body: result,
        }
      } finally {
        clearTimeout(timeout)
        signal?.removeEventListener('abort', cancel)
      }
    },
    async reissue(refreshToken: string) {
      return tokens(await request('app/reissue', { refreshToken }))
    },
    async logout(refreshToken: string, installationId?: string) {
      await request('app/logout', { refreshToken }, undefined, installationId)
    },
    async issueCode(accessToken: string, codeChallenge: string) {
      const { code } = record(
        await request('webview/code', { codeChallenge }, accessToken),
      )
      if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(code)) {
        throw new Error('Invalid WebView code')
      }
      return code
    },
  }
}
