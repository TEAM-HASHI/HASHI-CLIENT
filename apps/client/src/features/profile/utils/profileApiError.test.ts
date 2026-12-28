import { describe, expect, it, vi } from 'vitest'

import { applyProfileApiError } from '@/features/profile/utils/profileApiError'
import { ApiError } from '@/shared/api/apiError'
import type { ErrorResponse } from '@/shared/api/types'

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

describe('profileApiError', () => {
  it.each([
    ['USER-001', 'nickname', '중복된 닉네임입니다', '중복된 닉네임입니다'],
    [
      'USER-003',
      'phoneNumber',
      '중복된 전화번호입니다.',
      '이미 사용 중인 휴대폰 번호예요.',
    ],
  ])(
    'maps %s to the profile form',
    (code, field, serverMessage, expectedMessage) => {
      const setFieldError = vi.fn()
      const setFormError = vi.fn()

      const handled = applyProfileApiError(
        createErrorResponse(code, 409, serverMessage),
        { setFieldError, setFormError },
      )

      expect(handled).toBe(true)
      expect(setFieldError).toHaveBeenCalledWith(field, expectedMessage)
      expect(setFormError).not.toHaveBeenCalled()
    },
  )

  it('maps COMMON-400 field errors to profile form fields', () => {
    const setFieldError = vi.fn()
    const setFormError = vi.fn()

    const handled = applyProfileApiError(
      createErrorResponse('COMMON-400', 400, '잘못된 요청입니다', [
        {
          field: 'phone',
          rejectedValue: '010-1234-5678',
          reason: '연락처는 하이픈 없이 숫자 10~11자리로 입력해주세요',
        },
      ]),
      {
        setFieldError,
        setFormError,
      },
    )

    expect(handled).toBe(true)
    expect(setFieldError).toHaveBeenCalledWith(
      'phoneNumber',
      '연락처는 하이픈 없이 숫자 10~11자리로 입력해주세요',
    )
    expect(setFormError).not.toHaveBeenCalled()
  })

  it('uses form error when COMMON-400 has no mappable field error', () => {
    const setFieldError = vi.fn()
    const setFormError = vi.fn()

    const handled = applyProfileApiError(
      createErrorResponse('COMMON-400', 400, '잘못된 요청입니다', [
        {
          field: 'unknown',
          rejectedValue: '',
          reason: '알 수 없는 오류입니다',
        },
      ]),
      {
        setFieldError,
        setFormError,
      },
    )

    expect(handled).toBe(true)
    expect(setFieldError).not.toHaveBeenCalled()
    expect(setFormError).toHaveBeenCalledWith('잘못된 요청입니다')
  })

  it('does not handle unexpected errors', () => {
    const setFieldError = vi.fn()
    const setFormError = vi.fn()

    const handled = applyProfileApiError(new Error('network'), {
      setFieldError,
      setFormError,
    })

    expect(handled).toBe(false)
    expect(setFieldError).not.toHaveBeenCalled()
    expect(setFormError).not.toHaveBeenCalled()
  })
})
