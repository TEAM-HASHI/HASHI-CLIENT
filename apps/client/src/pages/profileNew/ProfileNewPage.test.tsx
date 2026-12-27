import { toastQueue } from '@hashi/hds-ui'
import { APPLE_ONBOARDING_RESUMED_EVENT } from '@hashi/mobile-webview-protocol/auth'
import '@testing-library/jest-dom/vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/app/router/path'
import { requestOnboarding } from '@/pages/profileNew/api/requestOnboarding'
import { uploadProfileImage } from '@/pages/profileNew/api/uploadProfileImage'
import {
  clearAuthSession,
  getAccessToken,
  getAuthSessionStatus,
  setOnboardingSession,
} from '@/shared/auth/authSession'
import { ApiError } from '@/shared/api/apiError'
import { request } from '@/shared/api/request'
import type { ErrorResponse } from '@/shared/api/types'
import { createQueryClient } from '@/shared/lib/queryClient'
import { DEFAULT_ERROR_MESSAGE } from '@/shared/api/errorPresentation'

import { ProfileNewPage } from '@/pages/profileNew/ProfileNewPage'

const { mockNavigate, mockSearchParams } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockSearchParams: new URLSearchParams(),
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useSearchParams: () => [mockSearchParams],
  }
})

vi.mock('@/pages/profileNew/api/requestOnboarding', () => ({
  requestOnboarding: vi.fn(),
}))

vi.mock('@/pages/profileNew/api/uploadProfileImage', () => ({
  uploadProfileImage: vi.fn(),
}))

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))

const mockedRequestOnboarding = vi.mocked(requestOnboarding)
const mockedUploadProfileImage = vi.mocked(uploadProfileImage)

const renderProfileNewPage = (ui = <ProfileNewPage />) => {
  const queryClient = createQueryClient()

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  )
}

const fillValidProfileFields = () => {
  fireEvent.change(screen.getByLabelText('닉네임'), {
    target: { value: '하시' },
  })
  fireEvent.change(screen.getByLabelText('생년월일'), {
    target: { value: '19980512' },
  })
  fireEvent.change(screen.getByLabelText('휴대폰 번호'), {
    target: { value: '01012345678' },
  })
  fireEvent.change(screen.getByLabelText('이메일'), {
    target: { value: 'hashi@example.com' },
  })
  for (const label of ['닉네임', '휴대폰 번호', '이메일']) {
    fireEvent.blur(screen.getByLabelText(label))
  }
}

const fillValidProfileForm = async () => {
  fillValidProfileFields()
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '완료' })).toBeEnabled(),
  )
}

const createErrorResponse = (
  code: string,
  status: number,
  message: string,
  errors?: ErrorResponse['errors'],
): ApiError =>
  new ApiError(
    {
      success: false,
      code,
      message,
      data: null,
      timestamp: '2026-07-14T00:00:00.000Z',
      path: '/api/v1/users/onboarding',
      ...(errors ? { errors } : {}),
    },
    status,
  )

describe('ProfileNewPage', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_ONBOARDING_PHONE_VERIFICATION_ENABLED', 'false')
    vi.mocked(request).mockImplementation(async (_path, options) => {
      const body = options?.json as Record<string, string>
      return Object.fromEntries(
        Object.keys(body).map((field) => [field, { available: true }]),
      )
    })
  })

  afterEach(() => {
    cleanup()
    toastQueue.clear()
    mockNavigate.mockClear()
    mockedRequestOnboarding.mockReset()
    mockedUploadProfileImage.mockReset()
    vi.mocked(request).mockReset()
    mockSearchParams.delete('redirectTo')
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    clearAuthSession()
  })

  describe('phone verification enabled', () => {
    const challenge = {
      challengeId: 'test-challenge',
      recipient: '1666-3538',
      text: '인증 1234',
      expiresInSeconds: 300,
    }

    beforeEach(() => {
      vi.stubEnv('VITE_ONBOARDING_PHONE_VERIFICATION_ENABLED', 'true')
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
        () => {},
      )
      const availability = vi.mocked(request).getMockImplementation()!
      vi.mocked(request).mockImplementation(async (path, options) => {
        if (path.endsWith('/phone/challenges')) return challenge
        if (path.endsWith('/phone/confirm')) return { verified: true }
        return availability(path, options)
      })
    })

    it('keeps the phone input on screen when the signup availability check is unauthorized', async () => {
      setOnboardingSession()
      vi.mocked(request).mockRejectedValueOnce(
        createErrorResponse('COMMON-401', 401, '인증이 필요합니다'),
      )
      renderProfileNewPage()
      const phoneInput = screen.getByLabelText('휴대폰 번호')
      fireEvent.change(phoneInput, { target: { value: '01012345678' } })
      fireEvent.blur(phoneInput)

      expect(
        await screen.findByText(
          '가입 인증을 확인할 수 없어요. 다시 로그인해 주세요.',
        ),
      ).toBeVisible()
      expect(phoneInput).toHaveValue('010-1234-5678')
      expect(screen.getByRole('button', { name: '인증하기' })).toBeDisabled()
      expect(mockNavigate).not.toHaveBeenCalled()
      expect(mockedRequestOnboarding).not.toHaveBeenCalled()
    })

    const issueChallenge = async () => {
      fillValidProfileFields()
      const verify = screen.getByRole('button', { name: '인증하기' })
      await waitFor(() => expect(verify).toBeEnabled())
      fireEvent.click(verify)
      return screen.findByRole('button', { name: '인증 확인' })
    }

    const resumeApp = () =>
      window.dispatchEvent(new Event(APPLE_ONBOARDING_RESUMED_EVENT))

    it.each(['issued', 'expired'] as const)(
      'restores the draft in a new WebView with an %s SMS challenge',
      async (phase) => {
        vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
          'iPhone HASHIApp/1 HASHIAppleAuth/1 HASHIAppleOnboarding/1',
        )
        const draft = {
          nickname: '하시',
          birthDate: '19980512',
          phoneNumber: '010-1234-5678',
          email: 'hashi@example.com',
          englishName: '',
          inviteCode: '',
        }
        const challengeId = '12345678-1234-1234-1234-123456789abc'
        const confirmations = vi.fn()
        const postMessage = vi.fn((message: string) => {
          const { id, request } = JSON.parse(message)
          if (!request) return
          if (request.operation === 'confirmPhoneChallenge')
            confirmations(request.body)
          const data =
            request.operation === 'confirmPhoneChallenge'
              ? { verified: true }
              : Object.fromEntries(
                  Object.keys(request.body).map((field) => [
                    field,
                    { available: true },
                  ]),
                )
          window.dispatchEvent(
            new CustomEvent('hashi-app-auth-v1', {
              detail: {
                id,
                status: 'onboarding-response',
                httpStatus: 200,
                body: { success: true, code: 'OK', message: 'ok', data },
              },
            }),
          )
        })
        vi.stubGlobal('ReactNativeWebView', { postMessage })
        setOnboardingSession('apple', {
          id: 1,
          draft,
          phone: {
            phase: 'issued',
            phone: '01012345678',
            challengeId,
            expiresAt: Date.now() + (phase === 'issued' ? 300_000 : -1),
          },
        })
        renderProfileNewPage()

        expect(screen.getByLabelText('닉네임')).toHaveValue(draft.nickname)
        expect(screen.getByLabelText('휴대폰 번호')).toHaveValue(
          draft.phoneNumber,
        )
        fireEvent.change(screen.getByLabelText('닉네임'), {
          target: { value: '하시수정' },
        })
        expect(
          postMessage.mock.calls.some(([message]) => {
            const sent = JSON.parse(message)
            return (
              sent.action === 'save-apple-onboarding-draft' &&
              sent.sessionId === 1 &&
              sent.draft.nickname === '하시수정'
            )
          }),
        ).toBe(true)
        if (phase === 'issued') {
          expect(
            await screen.findByRole('button', { name: '인증완료' }),
          ).toBeDisabled()
          expect(confirmations).toHaveBeenCalledExactlyOnceWith({
            phone: '01012345678',
            challengeId,
          })
        } else {
          expect(
            screen.getByRole('button', { name: '다시 인증' }),
          ).toBeInTheDocument()
          expect(confirmations).not.toHaveBeenCalled()
        }
        expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled()
      },
    )

    it.each([true, false])(
      'checks Apple SMS once on return (received: %s)',
      async (verified) => {
        vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
          'iPhone HASHIApp/1 HASHIAppleAuth/1 HASHIAppleOnboarding/1',
        )
        setOnboardingSession('apple')
        const operations: string[] = []
        const postMessage = vi.fn((message: string) => {
          const { id, request } = JSON.parse(message)
          operations.push(request.operation)
          const data =
            request.operation === 'issuePhoneChallenge'
              ? challenge
              : request.operation === 'confirmPhoneChallenge'
                ? { verified }
                : Object.fromEntries(
                    Object.keys(request.body).map((field) => [
                      field,
                      { available: true },
                    ]),
                  )
          window.dispatchEvent(
            new CustomEvent('hashi-app-auth-v1', {
              detail: {
                id,
                status: 'onboarding-response',
                httpStatus: 200,
                body: { success: true, code: 'OK', message: 'ok', data },
              },
            }),
          )
        })
        vi.stubGlobal('ReactNativeWebView', { postMessage })

        renderProfileNewPage()
        await issueChallenge()
        expect(operations).not.toContain('confirmPhoneChallenge')
        act(() => {
          resumeApp()
          resumeApp()
        })

        if (verified) {
          expect(
            await screen.findByText('휴대폰 번호 인증이 완료되었어요.'),
          ).toBeVisible()
        } else {
          expect(
            await screen.findByRole('button', { name: '다시 확인' }),
          ).toBeEnabled()
        }
        act(() => {
          resumeApp()
        })
        expect(
          operations.filter(
            (operation) => operation === 'confirmPhoneChallenge',
          ),
        ).toHaveLength(1)
        expect(screen.getByLabelText('휴대폰 번호')).toHaveValue(
          '010-1234-5678',
        )
      },
    )

    it.each([true, false])(
      'checks mobile web SMS once after the page becomes visible again (received: %s)',
      async (verified) => {
        vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
          'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Mobile Safari',
        )
        const visibility = vi
          .spyOn(document, 'visibilityState', 'get')
          .mockReturnValue('visible')
        const originalRequest = vi.mocked(request).getMockImplementation()!
        const confirmations = vi.fn().mockResolvedValue({ verified })
        vi.mocked(request).mockImplementation((path, options) =>
          path.endsWith('/phone/confirm')
            ? confirmations(options?.json)
            : originalRequest(path, options),
        )
        const changeVisibility = (value: DocumentVisibilityState) =>
          act(() => {
            visibility.mockReturnValue(value)
            document.dispatchEvent(new Event('visibilitychange'))
          })

        renderProfileNewPage()
        await issueChallenge()
        changeVisibility('visible')
        changeVisibility('hidden')
        expect(confirmations).not.toHaveBeenCalled()
        changeVisibility('visible')
        changeVisibility('visible')

        if (verified) {
          expect(
            await screen.findByRole('button', { name: '인증완료' }),
          ).toBeDisabled()
        } else {
          expect(
            await screen.findByRole('button', { name: '다시 확인' }),
          ).toBeEnabled()
        }
        changeVisibility('hidden')
        changeVisibility('visible')
        expect(confirmations).toHaveBeenCalledExactlyOnceWith({
          phone: '01012345678',
          challengeId: 'test-challenge',
        })
        expect(mockedRequestOnboarding).not.toHaveBeenCalled()
      },
    )

    it('enables desktop signup only after manual confirmation for the current number', async () => {
      renderProfileNewPage()
      const confirm = await issueChallenge()
      expect(screen.getByRole('button', { name: '완료' })).toBeDisabled()
      const [smsLink] = vi.mocked(HTMLAnchorElement.prototype.click).mock
        .contexts
      expect(smsLink).toHaveAttribute(
        'href',
        'sms:16663538?body=%EC%9D%B8%EC%A6%9D%201234',
      )
      expect(request).toHaveBeenCalledWith(
        'api/v1/users/onboarding/phone/challenges',
        expect.objectContaining({
          credentials: 'include',
          json: { phone: '01012345678' },
        }),
      )
      act(() => {
        resumeApp()
        const visibility = vi.spyOn(document, 'visibilityState', 'get')
        visibility.mockReturnValue('hidden')
        document.dispatchEvent(new Event('visibilitychange'))
        visibility.mockReturnValue('visible')
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(request).not.toHaveBeenCalledWith(
        'api/v1/users/onboarding/phone/confirm',
        expect.anything(),
      )
      fireEvent.click(confirm)
      expect(
        await screen.findByText('휴대폰 번호 인증이 완료되었어요.'),
      ).toBeVisible()
      expect(request).toHaveBeenCalledWith(
        'api/v1/users/onboarding/phone/confirm',
        expect.objectContaining({
          credentials: 'include',
          json: { phone: '01012345678', challengeId: 'test-challenge' },
        }),
      )
      expect(screen.getByRole('button', { name: '완료' })).toBeEnabled()

      const phone = screen.getByLabelText('휴대폰 번호')
      fireEvent.change(phone, { target: { value: '01087654321' } })
      expect(screen.getByRole('button', { name: '완료' })).toBeDisabled()
      expect(
        screen.getByText('번호를 변경했어요. 다시 인증해주세요.'),
      ).toBeVisible()
    })

    it('can issue a new challenge when opening the SMS composer fails', async () => {
      vi.mocked(HTMLAnchorElement.prototype.click).mockImplementationOnce(
        () => {
          throw new Error('SMS composer unavailable')
        },
      )
      renderProfileNewPage()
      fillValidProfileFields()
      const verify = screen.getByRole('button', { name: '인증하기' })
      await waitFor(() => expect(verify).toBeEnabled())
      fireEvent.click(verify)

      const retry = await screen.findByRole('button', { name: '다시 인증' })
      fireEvent.click(retry)

      expect(
        await screen.findByRole('button', { name: '인증 확인' }),
      ).toBeEnabled()
      expect(
        vi
          .mocked(request)
          .mock.calls.filter(([path]) => path.endsWith('/phone/challenges')),
      ).toHaveLength(2)
    })

    it('allows rechecking when the provider has not found the message', async () => {
      const implementation = vi.mocked(request).getMockImplementation()!
      vi.mocked(request).mockImplementation((path, options) =>
        path.endsWith('/phone/confirm')
          ? Promise.resolve({ verified: false })
          : implementation(path, options),
      )
      renderProfileNewPage()
      fireEvent.click(await issueChallenge())
      expect(
        await screen.findByRole('button', { name: '다시 확인' }),
      ).toBeEnabled()
      expect(screen.getByRole('button', { name: '완료' })).toBeDisabled()
    })

    it('requires a new challenge when confirmation has expired', async () => {
      const implementation = vi.mocked(request).getMockImplementation()!
      vi.mocked(request).mockImplementation((path, options) =>
        path.endsWith('/phone/confirm')
          ? Promise.reject(
              createErrorResponse(
                'USER-020',
                400,
                '휴대폰 번호를 다시 인증해주세요',
              ),
            )
          : implementation(path, options),
      )
      renderProfileNewPage()
      fireEvent.click(await issueChallenge())

      expect(
        await screen.findByText('인증 시간이 만료되었어요. 다시 시도해주세요.'),
      ).toBeVisible()
      expect(screen.getByRole('button', { name: '다시 인증' })).toBeEnabled()
      expect(screen.getByRole('button', { name: '완료' })).toBeDisabled()
    })

    it.each(['phone number', 'auth session'] as const)(
      'does not show an error toast when confirmation is cancelled by a change of %s',
      async (changed) => {
        const addToast = vi.spyOn(toastQueue, 'add')
        const implementation = vi.mocked(request).getMockImplementation()!
        let confirmSignal: AbortSignal | undefined
        let rejectConfirmation!: (error: Error) => void
        vi.mocked(request).mockImplementation((path, options) => {
          if (!path.endsWith('/phone/confirm'))
            return implementation(path, options)
          confirmSignal = options?.signal ?? undefined
          return new Promise((_resolve, reject) => {
            rejectConfirmation = reject
          })
        })

        setOnboardingSession()
        renderProfileNewPage()
        fireEvent.click(await issueChallenge())
        await waitFor(() => expect(confirmSignal).toBeDefined())

        if (changed === 'phone number') {
          fireEvent.change(screen.getByLabelText('휴대폰 번호'), {
            target: { value: '01098765432' },
          })
        } else {
          act(() => setOnboardingSession())
        }

        expect(confirmSignal?.aborted).toBe(true)
        await act(async () => {
          rejectConfirmation(
            new DOMException('Request was aborted', 'AbortError'),
          )
        })

        expect(addToast).not.toHaveBeenCalled()
      },
    )

    it('ignores a late confirmation after the phone number changes', async () => {
      const implementation = vi.mocked(request).getMockImplementation()!
      let confirmResponse!: (value: { verified: boolean }) => void
      vi.mocked(request).mockImplementation((path, options) =>
        path.endsWith('/phone/confirm')
          ? new Promise((resolve) => {
              confirmResponse = resolve
            })
          : implementation(path, options),
      )
      renderProfileNewPage()
      fireEvent.click(await issueChallenge())
      await waitFor(() => expect(confirmResponse).toBeTypeOf('function'))
      fireEvent.change(screen.getByLabelText('휴대폰 번호'), {
        target: { value: '01087654321' },
      })
      await act(async () => confirmResponse({ verified: true }))
      expect(screen.getByRole('button', { name: '완료' })).toBeDisabled()
      expect(
        screen.queryByText('휴대폰 번호 인증이 완료되었어요.'),
      ).not.toBeInTheDocument()
    })
  })

  it.each(['duplicate', 'failure'] as const)(
    'blocks onboarding while checking and preserves all input after an availability %s',
    async (outcome) => {
      let finishCheck!: () => void
      let firstNicknameCheck = true
      vi.mocked(request).mockImplementation(async (_path, options) => {
        const body = options?.json as Record<string, string>
        if (body.nickname && firstNicknameCheck) {
          firstNicknameCheck = false
          await new Promise<void>((resolve) => {
            finishCheck = resolve
          })
          if (outcome === 'failure')
            throw new Error('Availability request failed')
          return {
            nickname: { available: false, message: '서버 중복 닉네임 안내' },
          }
        }
        return Object.fromEntries(
          Object.keys(body).map((field) => [field, { available: true }]),
        )
      })
      renderProfileNewPage()
      fillValidProfileFields()
      fireEvent.change(screen.getByLabelText('영문 이름 (선택)'), {
        target: { value: 'HASHI' },
      })
      const submit = screen.getByRole('button', { name: '완료' })
      expect(submit).toBeDisabled()
      fireEvent.submit(screen.getByLabelText('닉네임').closest('form')!)
      expect(mockedRequestOnboarding).not.toHaveBeenCalled()
      await waitFor(() => expect(finishCheck).toBeTypeOf('function'))
      finishCheck()
      expect(
        await screen.findByText(
          outcome === 'failure'
            ? DEFAULT_ERROR_MESSAGE
            : '서버 중복 닉네임 안내',
        ),
      ).toBeInTheDocument()
      expect(screen.getByLabelText('닉네임')).toHaveValue('하시')
      expect(screen.getByLabelText('휴대폰 번호')).toHaveValue('010-1234-5678')
      expect(screen.getByLabelText('이메일')).toHaveValue('hashi@example.com')
      expect(screen.getByLabelText('생년월일')).toHaveValue('1998/05/12')
      expect(screen.getByLabelText('영문 이름 (선택)')).toHaveValue('HASHI')
      expect(submit).toBeDisabled()
      if (outcome === 'duplicate')
        fireEvent.change(screen.getByLabelText('닉네임'), {
          target: { value: '새하시' },
        })
      fireEvent.blur(screen.getByLabelText('닉네임'))
      await waitFor(() => expect(submit).toBeEnabled())
      expect(mockedRequestOnboarding).not.toHaveBeenCalled()
    },
  )

  it.each(['upload', 'onboarding'] as const)(
    'keeps the draft and preview and allows retry after %s fails',
    async (failureStage) => {
      vi.stubGlobal('URL', {
        ...URL,
        createObjectURL: vi.fn(() => 'blob:profile-preview'),
        revokeObjectURL: vi.fn(),
      })
      const file = new File(['profile'], 'profile.png', { type: 'image/png' })
      mockedUploadProfileImage.mockResolvedValue('users/15/profile/profile.png')
      mockedRequestOnboarding.mockResolvedValue({
        userId: 15,
        accessToken: 'access-token',
      })
      if (failureStage === 'upload') {
        mockedUploadProfileImage.mockRejectedValueOnce(
          new Error('upload failed'),
        )
      } else {
        mockedRequestOnboarding.mockRejectedValueOnce(
          createErrorResponse('COMMON-500', 500, 'server failed'),
        )
      }
      renderProfileNewPage()
      await fillValidProfileForm()
      fireEvent.change(screen.getByLabelText('프로필 이미지 파일 선택'), {
        target: { files: [file] },
      })
      fireEvent.click(screen.getByRole('button', { name: '완료' }))

      expect(
        await screen.findByText(
          failureStage === 'upload' ? DEFAULT_ERROR_MESSAGE : '서버 오류입니다',
        ),
      ).toBeInTheDocument()
      expect(screen.getByLabelText('닉네임')).toHaveValue('하시')
      expect(screen.getByLabelText('휴대폰 번호')).toHaveValue('010-1234-5678')
      expect(screen.getByLabelText('이메일')).toHaveValue('hashi@example.com')
      expect(screen.getByLabelText('생년월일')).toHaveValue('1998/05/12')
      expect(
        screen.getByRole('img', { name: '프로필 이미지' }),
      ).toHaveAttribute('src', 'blob:profile-preview')
      expect(mockNavigate).not.toHaveBeenCalled()
      expect(screen.getByRole('button', { name: '완료' })).toBeEnabled()
      if (failureStage === 'upload')
        expect(mockedRequestOnboarding).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: '완료' }))
      await waitFor(() => expect(getAccessToken()).toBe('access-token'))
      expect(mockedUploadProfileImage).toHaveBeenCalledTimes(
        failureStage === 'upload' ? 2 : 1,
      )
    },
  )

  it('rejects profile image files larger than 5MB and keeps the current image', () => {
    const createObjectUrl = vi.fn(() => 'blob:oversized-profile-preview')
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: createObjectUrl,
    })
    renderProfileNewPage()

    const oversizedImageFile = new File(
      [new Uint8Array(5 * 1024 * 1024 + 1)],
      'oversized-profile.png',
      { type: 'image/png' },
    )
    fireEvent.change(screen.getByLabelText('프로필 이미지 파일 선택'), {
      target: { files: [oversizedImageFile] },
    })

    expect(createObjectUrl).not.toHaveBeenCalled()
    expect(screen.getByTestId('avatar-placeholder')).toBeInTheDocument()
    expect(
      screen.getByText('5MB 이하의 이미지만 등록해주세요.'),
    ).toBeInTheDocument()
  })

  it('enables submit after required values are valid and navigates home after onboarding succeeds', async () => {
    mockedRequestOnboarding.mockResolvedValue({
      userId: 15,
      accessToken: 'onboarding-access-token',
    })
    renderProfileNewPage()

    await fillValidProfileForm()

    const submitButton = screen.getByRole('button', { name: '완료' })

    expect(submitButton).toBeEnabled()

    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockedRequestOnboarding).toHaveBeenCalledWith({
        nickname: '하시',
        birthDate: '1998-05-12',
        phone: '01012345678',
        email: 'hashi@example.com',
      })
      expect(mockNavigate).toHaveBeenCalledWith(ROUTES.home)
    })
    expect(getAccessToken()).toBe('onboarding-access-token')
    expect(getAuthSessionStatus()).toBe('authenticated')
  })

  describe('초대자 코드', () => {
    const mockInviteCodeResult = (result: boolean | Error) =>
      vi.mocked(request).mockImplementation(async (path, options) => {
        const body = options?.json as Record<string, string>
        if (String(path).includes('invite-code/validate')) {
          if (result instanceof Error) throw result
          return { valid: result }
        }
        return Object.fromEntries(
          Object.keys(body).map((field) => [field, { available: true }]),
        )
      })
    const typeInviteCode = (value: string) =>
      fireEvent.change(screen.getByLabelText('초대자 코드 (선택)'), {
        target: { value },
      })
    const submitButton = () => screen.getByRole('button', { name: '완료' })
    const message = () => screen.getByRole('status')

    it('유효한 코드는 확인 문구를 보이고 trim한 코드를 가입 요청에 보낸다', async () => {
      mockInviteCodeResult(true)
      mockedRequestOnboarding.mockResolvedValue({ userId: 1, accessToken: 't' })
      renderProfileNewPage()
      await fillValidProfileForm()

      typeInviteCode(' AbC123 ')
      expect(submitButton()).toBeDisabled()
      await waitFor(() =>
        expect(message()).toHaveTextContent('확인되었습니다.'),
      )
      expect(submitButton()).toBeEnabled()

      fireEvent.click(submitButton())

      await waitFor(() =>
        expect(mockedRequestOnboarding).toHaveBeenCalledWith(
          expect.objectContaining({ inviteCode: 'AbC123' }),
        ),
      )
    })

    it('무효한 코드는 오류 문구를 보이고 완료를 막으며 지우면 복귀한다', async () => {
      mockInviteCodeResult(false)
      renderProfileNewPage()
      await fillValidProfileForm()

      typeInviteCode('NOPE')
      await waitFor(() =>
        expect(message()).toHaveTextContent('존재하지 않는 코드 입니다.'),
      )
      expect(submitButton()).toBeDisabled()

      typeInviteCode('')
      expect(message()).toBeEmptyDOMElement()
      expect(submitButton()).toBeEnabled()
    })

    it('검사 실패는 무효 문구 없이 완료를 막고 다시 입력하면 재검사한다', async () => {
      mockInviteCodeResult(new Error('network'))
      renderProfileNewPage()
      await fillValidProfileForm()

      typeInviteCode('ABC')
      await waitFor(() =>
        expect(vi.mocked(request)).toHaveBeenCalledWith(
          'api/v1/users/onboarding/invite-code/validate',
          expect.anything(),
        ),
      )
      await act(async () => undefined)
      expect(message()).toBeEmptyDOMElement()
      expect(submitButton()).toBeDisabled()

      mockInviteCodeResult(true)
      typeInviteCode('ABCD')
      await waitFor(() =>
        expect(message()).toHaveTextContent('확인되었습니다.'),
      )
      expect(submitButton()).toBeEnabled()
    })

    it('코드를 입력하지 않으면 inviteCode 필드를 보내지 않는다', async () => {
      mockedRequestOnboarding.mockResolvedValue({ userId: 1, accessToken: 't' })
      renderProfileNewPage()
      await fillValidProfileForm()

      fireEvent.click(submitButton())

      await waitFor(() => expect(mockedRequestOnboarding).toHaveBeenCalled())
      expect(mockedRequestOnboarding.mock.calls[0][0]).not.toHaveProperty(
        'inviteCode',
      )
    })
  })

  it('uploads the selected profile image and sends the file key in onboarding body', async () => {
    const createObjectUrl = vi.fn(() => 'blob:profile-preview')
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: createObjectUrl,
    })
    const imageFile = new File(['profile'], 'profile.png', {
      type: 'image/png',
    })
    mockedUploadProfileImage.mockResolvedValue('users/15/profile/profile.png')
    mockedRequestOnboarding.mockResolvedValue({
      userId: 15,
      accessToken: 'onboarding-access-token',
    })
    renderProfileNewPage()

    await fillValidProfileForm()
    fireEvent.change(screen.getByLabelText('프로필 이미지 파일 선택'), {
      target: { files: [imageFile] },
    })
    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    await waitFor(() => {
      expect(mockedUploadProfileImage).toHaveBeenCalledWith(imageFile)
      expect(mockedRequestOnboarding).toHaveBeenCalledWith({
        nickname: '하시',
        birthDate: '1998-05-12',
        phone: '01012345678',
        email: 'hashi@example.com',
        profileImageKey: 'users/15/profile/profile.png',
      })
    })
  })

  it('reuses the uploaded profile image key when onboarding validation is retried with the same file', async () => {
    const imageFile = new File(['profile'], 'profile.png', {
      type: 'image/png',
    })
    mockedUploadProfileImage.mockResolvedValue('users/15/profile/profile.png')
    mockedRequestOnboarding
      .mockRejectedValueOnce(
        createErrorResponse('USER-001', 409, '중복된 닉네임입니다'),
      )
      .mockResolvedValueOnce({
        userId: 15,
        accessToken: 'onboarding-access-token',
      })
    renderProfileNewPage()

    await fillValidProfileForm()
    fireEvent.change(screen.getByLabelText('프로필 이미지 파일 선택'), {
      target: { files: [imageFile] },
    })
    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    expect(await screen.findByText('중복된 닉네임입니다')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('닉네임'), {
      target: { value: '새하시' },
    })
    fireEvent.blur(screen.getByLabelText('닉네임'))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '완료' })).toBeEnabled(),
    )
    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    await waitFor(() => {
      expect(mockedRequestOnboarding).toHaveBeenCalledTimes(2)
    })
    expect(mockedUploadProfileImage).toHaveBeenCalledTimes(1)
  })

  it('shows nickname field error when onboarding API responds with USER-001', async () => {
    mockedRequestOnboarding.mockRejectedValue(
      createErrorResponse('USER-001', 409, '중복된 닉네임입니다'),
    )
    renderProfileNewPage()

    await fillValidProfileForm()
    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    expect(await screen.findByText('중복된 닉네임입니다')).toBeInTheDocument()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('shows validation field reason when onboarding API responds with COMMON-400 errors', async () => {
    mockedRequestOnboarding.mockRejectedValue(
      createErrorResponse('COMMON-400', 400, '잘못된 요청입니다', [
        {
          field: 'phone',
          rejectedValue: '010-1234-5678',
          reason: '연락처는 하이픈 없이 숫자 10~11자리로 입력해주세요',
        },
      ]),
    )
    renderProfileNewPage()

    await fillValidProfileForm()
    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    expect(
      await screen.findByText(
        '연락처는 하이픈 없이 숫자 10~11자리로 입력해주세요',
      ),
    ).toBeInTheDocument()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('shows the nameEng validation reason under the English name field', async () => {
    mockedRequestOnboarding.mockRejectedValue(
      createErrorResponse('COMMON-400', 400, '잘못된 요청입니다', [
        {
          field: 'nameEng',
          rejectedValue: 'HASHI ENGLISH NAME OVER LIMIT',
          reason: '영문 이름은 20자 이하로 입력해주세요',
        },
      ]),
    )
    renderProfileNewPage()

    await fillValidProfileForm()
    fireEvent.change(screen.getByLabelText('영문 이름 (선택)'), {
      target: { value: 'HASHI' },
    })
    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    expect(
      await screen.findByText('영문 이름은 20자 이하로 입력해주세요'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('영문 이름 (선택)')).toHaveAttribute(
      'aria-describedby',
      'profile-english-name-error',
    )
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('shows a form error when onboarding API responds with USER-004', async () => {
    mockedRequestOnboarding.mockRejectedValue(
      createErrorResponse('USER-004', 409, '이미 사용 중인 가입 정보입니다'),
    )
    renderProfileNewPage()

    await fillValidProfileForm()
    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    expect(
      await screen.findByText('이미 사용 중인 가입 정보입니다'),
    ).toBeInTheDocument()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it.each([
    ['COMMON-401', 401, '인증이 필요합니다'],
    ['COMMON-403', 403, '권한이 없습니다'],
  ])(
    'clears onboarding session and redirects to login-required for %s',
    async (code, status, message) => {
      setOnboardingSession()
      mockedRequestOnboarding.mockRejectedValue(
        createErrorResponse(code, status, message),
      )
      renderProfileNewPage()

      await fillValidProfileForm()
      fireEvent.click(screen.getByRole('button', { name: '완료' }))

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.loginRequired, {
          replace: true,
        })
      })
      expect(getAuthSessionStatus()).toBe('unauthenticated')
    },
  )

  it('prevents duplicate onboarding requests while submit is pending', async () => {
    mockedRequestOnboarding.mockImplementation(
      () =>
        new Promise(() => {
          // Keep the request pending to verify duplicate prevention.
        }),
    )
    renderProfileNewPage()

    await fillValidProfileForm()
    const submitButton = screen.getByRole('button', { name: '완료' })

    act(() => {
      fireEvent.click(submitButton)
      fireEvent.click(submitButton)
    })

    await waitFor(() => {
      expect(mockedRequestOnboarding).toHaveBeenCalledTimes(1)
    })
  })

  it('disables profile fields and image actions while submit is pending', async () => {
    mockedRequestOnboarding.mockImplementation(
      () =>
        new Promise(() => {
          // Keep the request pending while asserting the locked form state.
        }),
    )
    renderProfileNewPage()

    await fillValidProfileForm()
    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    await waitFor(() => {
      expect(mockedRequestOnboarding).toHaveBeenCalledTimes(1)
    })

    expect(screen.getByLabelText('닉네임')).toBeDisabled()
    expect(screen.getByLabelText('생년월일')).toBeDisabled()
    expect(screen.getByLabelText('휴대폰 번호')).toBeDisabled()
    expect(screen.getByLabelText('영문 이름 (선택)')).toBeDisabled()
    expect(screen.getByLabelText('이메일')).toBeDisabled()
    expect(
      screen.getByRole('button', { name: '프로필 이미지 수정' }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: '프로필 삭제' })).toBeDisabled()
    expect(screen.getByLabelText('프로필 이미지 파일 선택')).toBeDisabled()
  })

  it('navigates to an allowed redirectTo path after onboarding succeeds', async () => {
    mockedRequestOnboarding.mockResolvedValue({
      userId: 15,
      accessToken: 'onboarding-access-token',
    })
    mockSearchParams.set('redirectTo', '/restaurants/1/reviews/new')
    renderProfileNewPage()

    await fillValidProfileForm()

    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/restaurants/1/reviews/new')
    })
  })

  it('preserves search and hash on an allowed redirectTo path after onboarding succeeds', async () => {
    mockedRequestOnboarding.mockResolvedValue({
      userId: 15,
      accessToken: 'onboarding-access-token',
    })
    mockSearchParams.set(
      'redirectTo',
      '/restaurants/1/reviews/new?reservationId=1#review-form',
    )
    renderProfileNewPage()

    await fillValidProfileForm()

    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/restaurants/1/reviews/new?reservationId=1#review-form',
      )
    })
  })

  it('ignores unsupported internal redirectTo paths after onboarding succeeds', async () => {
    mockedRequestOnboarding.mockResolvedValue({
      userId: 15,
      accessToken: 'onboarding-access-token',
    })
    mockSearchParams.set('redirectTo', ROUTES.withdrawal)
    renderProfileNewPage()

    await fillValidProfileForm()

    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(ROUTES.home)
    })
  })

  it('ignores external redirectTo URLs after onboarding succeeds', async () => {
    mockedRequestOnboarding.mockResolvedValue({
      userId: 15,
      accessToken: 'onboarding-access-token',
    })
    mockSearchParams.set('redirectTo', 'https://example.com/reviews/new')
    renderProfileNewPage()

    await fillValidProfileForm()

    fireEvent.click(screen.getByRole('button', { name: '완료' }))

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(ROUTES.home)
    })
  })
})
