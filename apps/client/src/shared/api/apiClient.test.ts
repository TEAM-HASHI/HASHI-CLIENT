import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { mockKy, mockKyCreate } = vi.hoisted(() => {
  const mockKy = vi.fn()
  return { mockKy, mockKyCreate: vi.fn(() => mockKy) }
})

vi.mock('ky', () => ({
  default: {
    create: mockKyCreate,
  },
}))

const getApiClientOptions = async () => {
  await import('@/shared/api/apiClient')

  const calls = mockKyCreate.mock.calls as unknown as Array<
    [
      {
        baseUrl: string
        timeout: number
        retry: number
        throwHttpErrors: boolean
      },
    ]
  >

  return calls[0]?.[0]
}

describe('apiClient', () => {
  const qaOrigin = 'https://hashi-client-qa-gyeongbinmins-projects.vercel.app'
  const iPhoneSafari =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'

  const setBrowser = (origin: string, userAgent: string) => {
    const browser = {
      location: { origin },
      navigator: { userAgent },
      get top() {
        return this
      },
    }
    vi.stubGlobal('window', browser)
  }

  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.hashi.test')
    vi.stubEnv('VITE_QA_SESSION_PROXY_ORIGIN', qaOrigin)
    mockKy.mockClear()
    mockKyCreate.mockClear()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('creates ky client with common API options', async () => {
    const options = await getApiClientOptions()

    expect(options).toEqual({
      baseUrl: 'https://api.hashi.test',
      timeout: 10_000,
      retry: 0,
      throwHttpErrors: false,
    })
  })

  it('keeps the QA iPhone Safari signup cookie on one origin from login through availability', async () => {
    setBrowser(qaOrigin, iPhoneSafari)
    const { apiClient } = await import('@/shared/api/apiClient')
    const options = { method: 'post', credentials: 'include' } as const
    for (const path of [
      'api/v1/auth/kakao/login',
      'api/v1/auth/me',
      'api/v1/auth/reissue',
      'api/v1/auth/logout',
      'api/v1/users/availability',
      'api/v1/users/onboarding',
      'api/v1/users/onboarding/phone/challenges',
      'api/v1/uploads/presigned-urls',
    ]) {
      apiClient(path, options)
      expect(mockKy).toHaveBeenLastCalledWith(path, {
        ...options,
        baseUrl: qaOrigin,
      })
    }

    apiClient('api/v1/restaurants')
    expect(mockKy).toHaveBeenLastCalledWith('api/v1/restaurants', undefined)
  })

  it.each([
    [
      qaOrigin,
      'Mozilla/5.0 (Macintosh; Intel Mac OS X) Version/26.0 Safari/605.1.15',
    ],
    [qaOrigin, `${iPhoneSafari} HASHIApp/1`],
    [qaOrigin, `${iPhoneSafari} CriOS/140.0`],
    ['https://mobile-qa.hashi.kr', iPhoneSafari],
    ['https://www.hashi.kr', iPhoneSafari],
  ])('keeps the configured API for %s with %s', async (origin, userAgent) => {
    setBrowser(origin, userAgent)
    const { apiClient } = await import('@/shared/api/apiClient')

    apiClient('api/v1/users/availability')

    expect(mockKy).toHaveBeenCalledExactlyOnceWith(
      'api/v1/users/availability',
      undefined,
    )
  })
})
