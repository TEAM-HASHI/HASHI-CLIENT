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

export const createAppAuthApi = (apiUrl: string | undefined) => {
  const base = getHttpsUrl(apiUrl)

  const post = async (
    path: string,
    body: object,
    access?: string,
    installationId?: string,
  ) => {
    if (!base) throw new Error('Missing HTTPS app API URL')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10_000)
    try {
      const response = await fetch(new URL(`/api/v1/auth/${path}`, base), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(access ? { Authorization: `Bearer ${access}` } : {}),
          ...(installationId ? { 'X-Installation-Id': installationId } : {}),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
        credentials: 'omit',
      })
      if (response.status === 401 && path !== 'app/kakao/login') {
        throw new AppSessionExpired()
      }
      if (path === 'app/reissue' && [400, 403, 404].includes(response.status)) {
        throw new AppSessionRestoreRejected('Saved app session was rejected')
      }
      if (!response.ok) throw new Error('App auth request failed')
      const result = record(await response.json())
      if (result.success !== true) {
        throw new Error('App auth request failed')
      }
      return result.data
    } finally {
      clearTimeout(timeout)
    }
  }

  return {
    async login(kakaoAccessToken: string) {
      const result = record(await post('app/kakao/login', { kakaoAccessToken }))
      if (result.registered === false) return { registered: false } as const
      if (result.registered !== true) throw new Error('Invalid login result')
      return { registered: true, tokens: tokens(result.tokens) } as const
    },
    async reissue(refreshToken: string) {
      return tokens(await post('app/reissue', { refreshToken }))
    },
    async logout(refreshToken: string, installationId?: string) {
      await post('app/logout', { refreshToken }, undefined, installationId)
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
