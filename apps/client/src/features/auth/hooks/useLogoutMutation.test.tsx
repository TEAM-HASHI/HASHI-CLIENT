import { showToast } from '@hashi/hds-ui'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useLogoutMutation } from '@/features/auth/hooks/useLogoutMutation'
import { apiClient } from '@/shared/api/apiClient'
import { isHashiApp, requestAppAuth } from '@/shared/auth/appAuthChannel'
import {
  getAccessToken,
  setAccessToken,
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'

vi.mock('@hashi/hds-ui', () => ({ showToast: vi.fn() }))
vi.mock('@/shared/api/apiClient', () => ({ apiClient: vi.fn() }))
vi.mock('@/shared/auth/appAuthChannel', () => ({
  isHashiApp: vi.fn(),
  requestAppAuth: vi.fn(),
}))

const setup = () => {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  client.setQueryData(['my-profile'], { nickname: '이전 사용자' })
  client.setQueryData(['restaurants'], { isSaved: true })
  const onLoggedOut = vi.fn()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  setAccessToken('access-token')
  const hook = renderHook(() => useLogoutMutation(onLoggedOut), { wrapper })
  return { ...hook, client, onLoggedOut }
}

afterEach(() => {
  cleanup()
  clearAuthSession()
  vi.resetAllMocks()
})

describe('useLogoutMutation', () => {
  it('revokes the app session via the bridge and clears WebView state', async () => {
    vi.mocked(isHashiApp).mockReturnValue(true)
    vi.mocked(requestAppAuth).mockResolvedValue({ status: 'signed-out' })
    const { result, client, onLoggedOut } = setup()
    await act(async () => {
      await result.current.mutateAsync()
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(requestAppAuth).toHaveBeenCalledWith('logout')
    expect(apiClient).not.toHaveBeenCalled()
    expect(getAccessToken()).toBeUndefined()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
    expect(onLoggedOut).toHaveBeenCalledOnce()
  })

  it('clears WebView state without claiming native or server logout succeeded', async () => {
    vi.mocked(isHashiApp).mockReturnValue(true)
    vi.mocked(requestAppAuth).mockResolvedValue({
      status: 'logout-unconfirmed',
    })
    const { result, client, onLoggedOut } = setup()

    await act(async () => {
      await result.current.mutateAsync()
    })

    expect(showToast).toHaveBeenCalledExactlyOnceWith({
      children: '앱 또는 서버의 로그아웃 완료 여부를 확인하지 못했어요.',
    })
    expect(apiClient).not.toHaveBeenCalled()
    expect(getAccessToken()).toBeUndefined()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
    expect(onLoggedOut).toHaveBeenCalledOnce()
  })

  it('keeps the WebView session available to retry when native logout rejects', async () => {
    vi.mocked(isHashiApp).mockReturnValue(true)
    vi.mocked(requestAppAuth)
      .mockRejectedValueOnce(new Error('App auth failed'))
      .mockResolvedValueOnce({ status: 'signed-out' })
    const { result, client, onLoggedOut } = setup()

    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toThrow(
        'App auth failed',
      )
    })
    expect(getAccessToken()).toBe('access-token')
    expect(client.getQueryData(['my-profile'])).toBeDefined()
    expect(onLoggedOut).not.toHaveBeenCalled()

    await act(async () => {
      await result.current.mutateAsync()
    })
    expect(getAccessToken()).toBeUndefined()
    expect(onLoggedOut).toHaveBeenCalledOnce()
  })

  it('sends only the refresh cookie and clears session-dependent caches after success', async () => {
    vi.mocked(apiClient).mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          code: 'AUTH-205',
          message: '로그아웃에 성공했습니다',
          data: null,
        }),
      ),
    )
    const { result, client, onLoggedOut } = setup()
    await act(async () => {
      await result.current.mutateAsync()
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(apiClient).toHaveBeenCalledWith('api/v1/auth/logout', {
      method: 'post',
      credentials: 'include',
      signal: expect.any(AbortSignal),
    })
    expect(getAccessToken()).toBeUndefined()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
    expect(onLoggedOut).toHaveBeenCalledOnce()
  })

  it.each(['AUTH-001', 'AUTH-002', 'AUTH-003', 'AUTH-004'])(
    'clears stale web state on logout when refresh is unavailable (%s)',
    async (code) => {
      vi.mocked(apiClient).mockResolvedValue(
        Response.json(
          {
            success: false,
            code,
            message: '세션 만료',
            data: null,
            timestamp: '2026-12-22',
            path: '/api/v1/auth/logout',
          },
          { status: 401 },
        ),
      )
      const { result, client, onLoggedOut } = setup()
      await act(async () => {
        await result.current.mutateAsync()
      })
      expect(getAccessToken()).toBeUndefined()
      expect(client.getQueryCache().getAll()).toHaveLength(0)
      expect(onLoggedOut).toHaveBeenCalledOnce()
    },
  )

  it('keeps the session on an unrecognized logout rejection', async () => {
    vi.mocked(apiClient).mockResolvedValue(
      Response.json(
        {
          success: false,
          code: 'COMMON-401',
          message: '인증 필요',
          data: null,
          timestamp: '2026-12-22',
          path: '/api/v1/auth/logout',
        },
        { status: 401 },
      ),
    )
    const { result, client, onLoggedOut } = setup()
    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toThrow()
    })
    expect(getAccessToken()).toBe('access-token')
    expect(client.getQueryData(['my-profile'])).toBeDefined()
    expect(onLoggedOut).not.toHaveBeenCalled()
  })

  it('preserves session and caches when the server rejects logout', async () => {
    vi.mocked(apiClient).mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          code: 'COMMON-403',
          message: '접근 권한이 없습니다.',
          data: null,
          timestamp: '2026-10-05',
          path: '/api/v1/auth/logout',
        }),
        { status: 403 },
      ),
    )
    const { result, client, onLoggedOut } = setup()
    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toThrow()
    })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(getAccessToken()).toBe('access-token')
    expect(client.getQueryData(['my-profile'])).toBeDefined()
    expect(onLoggedOut).not.toHaveBeenCalled()
  })

  it('completes logout cleanup when the session expires before logout succeeds', async () => {
    let resolveLogout!: (response: Response) => void
    vi.mocked(apiClient).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLogout = resolve
        }) as never,
    )
    const { result, client, onLoggedOut } = setup()
    let completion!: Promise<unknown>
    await act(async () => {
      completion = result.current.mutateAsync()
    })
    await waitFor(() => expect(apiClient).toHaveBeenCalledOnce())
    clearAuthSession()
    await act(async () => {
      resolveLogout(
        new Response(
          JSON.stringify({
            success: true,
            code: 'AUTH-205',
            message: 'ok',
            data: null,
          }),
        ),
      )
      await completion
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(getAccessToken()).toBeUndefined()
    expect(client.getQueryCache().getAll()).toHaveLength(0)
    expect(onLoggedOut).toHaveBeenCalledOnce()
  })

  it('does not clear a new session or its caches when an older logout succeeds', async () => {
    let resolveLogout!: (response: Response) => void
    vi.mocked(apiClient).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLogout = resolve
        }) as never,
    )
    const { result, client, onLoggedOut } = setup()
    let completion!: Promise<unknown>
    await act(async () => {
      completion = result.current.mutateAsync()
    })
    await waitFor(() => expect(apiClient).toHaveBeenCalledOnce())
    startAuthenticatedSession('new-session')
    client.setQueryData(['my-profile'], { nickname: '새 사용자' })
    await act(async () => {
      resolveLogout(
        new Response(
          JSON.stringify({
            success: true,
            code: 'AUTH-205',
            message: 'ok',
            data: null,
          }),
        ),
      )
      await completion
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(getAccessToken()).toBe('new-session')
    expect(client.getQueryData(['my-profile'])).toEqual({
      nickname: '새 사용자',
    })
    expect(onLoggedOut).not.toHaveBeenCalled()
  })
})
