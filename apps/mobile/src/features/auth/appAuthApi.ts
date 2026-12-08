import type { AppAppleLoginFailureReason } from '@hashi/mobile-webview-protocol/auth'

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

export const createAppAuthApi = (apiUrl: string | undefined) => {
  const base = getHttpsUrl(apiUrl)

  const post = async (path: string, body: object, access?: string) => {
    if (!base) throw new Error('Missing HTTPS app API URL')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10_000)
    try {
      const response = await fetch(new URL(`/api/v1/auth/${path}`, base), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(access ? { Authorization: `Bearer ${access}` } : {}),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
        credentials: 'omit',
      })
      if (response.status === 401 && !path.endsWith('/login')) {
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
    const result = record(await post(path, credentials))
    if (result.registered === false) return { registered: false } as const
    if (result.registered !== true) throw new Error('Invalid login result')
    return { registered: true, tokens: tokens(result.tokens) } as const
  }

  return {
    login: (kakaoAccessToken: string) =>
      login('app/kakao/login', { kakaoAccessToken }),
    async loginWithApple(authorizationCode: string) {
      if (!authorizationCode.trim() || authorizationCode.length > 4096) {
        throw new AppAppleLoginError('invalid-code')
      }
      return login(APPLE_LOGIN_PATH, { authorizationCode })
    },
    async reissue(refreshToken: string) {
      return tokens(await post('app/reissue', { refreshToken }))
    },
    async logout(refreshToken: string) {
      await post('app/logout', { refreshToken })
    },
    async issueCode(accessToken: string, codeChallenge: string) {
      const { code } = record(
        await post('webview/code', { codeChallenge }, accessToken),
      )
      if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(code)) {
        throw new Error('Invalid WebView code')
      }
      return code
    },
  }
}
