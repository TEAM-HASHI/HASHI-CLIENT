import { act, renderHook, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildKakaoAuthorizeUrl,
  createKakaoOAuthState,
  saveKakaoOAuthState,
} from '@/features/auth/utils/kakaoOAuth'
import { navigateToExternalUrl } from '@/features/auth/utils/externalNavigation'

import { useKakaoOAuthStart } from '@/features/auth/hooks/useKakaoOAuthStart'
import { requestAppWebViewSession } from '@/features/auth/api/appWebViewSession'
import { isHashiApp } from '@/shared/auth/appAuthChannel'
import { clearAuthSession, getAccessToken } from '@/shared/auth/authSession'

vi.mock('@/features/auth/api/appWebViewSession', () => ({
  requestAppWebViewSession: vi.fn(),
}))
vi.mock('@/shared/auth/appAuthChannel', () => ({ isHashiApp: vi.fn() }))

const wrapper = ({ children }: PropsWithChildren) => (
  <MemoryRouter>{children}</MemoryRouter>
)
const renderLogin = () => renderHook(() => useKakaoOAuthStart(), { wrapper })

vi.mock('@/features/auth/utils/kakaoOAuth', () => ({
  buildKakaoAuthorizeUrl: vi.fn(),
  createKakaoOAuthState: vi.fn(),
  saveKakaoOAuthState: vi.fn(),
}))

vi.mock('@/features/auth/utils/externalNavigation', () => ({
  navigateToExternalUrl: vi.fn(),
}))

const mockedCreateKakaoOAuthState = vi.mocked(createKakaoOAuthState)
const mockedSaveKakaoOAuthState = vi.mocked(saveKakaoOAuthState)
const mockedBuildKakaoAuthorizeUrl = vi.mocked(buildKakaoAuthorizeUrl)
const mockedNavigateToExternalUrl = vi.mocked(navigateToExternalUrl)

describe('useKakaoOAuthStart', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isHashiApp).mockReturnValue(false)
    clearAuthSession()
    mockedCreateKakaoOAuthState.mockReturnValue({
      state: 'state-123',
      createdAt: 1,
      redirectTo: '/restaurants/1/reservations/new',
    })
    mockedSaveKakaoOAuthState.mockReturnValue(true)
    mockedBuildKakaoAuthorizeUrl.mockReturnValue('https://kauth.kakao.com')
  })

  it('stores OAuth state and moves to Kakao authorize URL', () => {
    const { result } = renderLogin()

    act(() => {
      result.current.startKakaoOAuth('/restaurants/1/reservations/new')
    })

    expect(mockedCreateKakaoOAuthState).toHaveBeenCalledWith(
      '/restaurants/1/reservations/new',
    )
    expect(mockedSaveKakaoOAuthState).toHaveBeenCalledWith({
      state: 'state-123',
      createdAt: 1,
      redirectTo: '/restaurants/1/reservations/new',
    })
    expect(mockedBuildKakaoAuthorizeUrl).toHaveBeenCalledWith('state-123')
    expect(mockedNavigateToExternalUrl).toHaveBeenCalledWith(
      'https://kauth.kakao.com',
    )
  })

  it('does not navigate when OAuth state cannot be stored', () => {
    mockedSaveKakaoOAuthState.mockReturnValue(false)
    const { result } = renderLogin()

    act(() => {
      result.current.startKakaoOAuth()
    })

    expect(mockedBuildKakaoAuthorizeUrl).not.toHaveBeenCalled()
    expect(mockedNavigateToExternalUrl).not.toHaveBeenCalled()
  })

  it('does not navigate when Kakao authorize URL cannot be built', () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)
    mockedBuildKakaoAuthorizeUrl.mockImplementation(() => {
      throw new Error('VITE_KAKAO_CLIENT_ID 환경 변수가 필요합니다.')
    })
    const { result } = renderLogin()

    act(() => {
      result.current.startKakaoOAuth()
    })

    expect(mockedNavigateToExternalUrl).not.toHaveBeenCalled()
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      new Error('VITE_KAKAO_CLIENT_ID 환경 변수가 필요합니다.'),
    )

    consoleErrorSpy.mockRestore()
  })

  it('starts only native login in the app and uses the resulting web token', async () => {
    vi.mocked(isHashiApp).mockReturnValue(true)
    vi.mocked(requestAppWebViewSession).mockResolvedValue({
      status: 'authenticated',
      accessToken: 'web-access',
      subjectId: 42,
    })
    const { result } = renderLogin()
    act(() => result.current.startKakaoOAuth('/saved'))
    await waitFor(() => expect(getAccessToken()).toBe('web-access'))
    expect(requestAppWebViewSession).toHaveBeenCalledWith('login')
    expect(mockedCreateKakaoOAuthState).not.toHaveBeenCalled()
  })

  it('ignores another login press until cancellation, then allows a new press', async () => {
    vi.mocked(isHashiApp).mockReturnValue(true)
    const session = vi.mocked(requestAppWebViewSession)
    let cancel!: () => void
    const pending = new Promise<Awaited<ReturnType<typeof session>>>(
      (resolve) => {
        cancel = () => resolve({ status: 'cancelled' })
      },
    )
    session
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce({ status: 'cancelled' })
    const first = renderLogin()
    const second = renderLogin()

    act(() => {
      first.result.current.startKakaoOAuth()
      second.result.current.startKakaoOAuth()
    })
    expect(session).toHaveBeenCalledTimes(1)

    await act(async () => {
      cancel()
    })
    expect(session).toHaveBeenCalledTimes(1)

    await act(async () => second.result.current.startKakaoOAuth())
    expect(session).toHaveBeenCalledTimes(2)
  })
})
