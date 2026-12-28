import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { useInviteCodeValidation } from '@/features/profile/hooks/useInviteCodeValidation'
import { request } from '@/shared/api/request'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))

const setup = (initial: string) => {
  startAuthenticatedSession('token')
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(({ value }) => useInviteCodeValidation(value), {
    wrapper,
    initialProps: { value: initial },
  })
}

afterEach(() => {
  cleanup()
  clearAuthSession()
  vi.resetAllMocks()
})

it('비어 있으면 검사하지 않고 제출을 막지 않는다', () => {
  const { result } = setup('  ')
  expect(result.current).toMatchObject({
    canSubmit: true,
    successMessage: '',
    errorMessage: '',
  })
  expect(request).not.toHaveBeenCalled()
})

it('검사 중에는 문구 없이 제출을 막고, 유효하면 trim한 코드로 확인 문구를 낸다', async () => {
  vi.mocked(request).mockResolvedValue({ valid: true })
  const { result } = setup(' Abc ')
  expect(result.current).toMatchObject({ canSubmit: false, successMessage: '' })
  await waitFor(() =>
    expect(result.current.successMessage).toBe('확인되었습니다.'),
  )
  expect(result.current.canSubmit).toBe(true)
  expect(vi.mocked(request).mock.calls[0][1]).toMatchObject({
    json: { inviteCode: 'Abc' },
  })
})

it('무효면 오류 문구를 내고 제출을 막는다', async () => {
  vi.mocked(request).mockResolvedValue({ valid: false })
  const { result } = setup('NOPE')
  await waitFor(() =>
    expect(result.current.errorMessage).toBe('존재하지 않는 코드 입니다.'),
  )
  expect(result.current.canSubmit).toBe(false)
})

it('검사 실패는 무효로 단정하지 않고, 다시 입력하면 재검사한다', async () => {
  vi.mocked(request).mockRejectedValueOnce(new Error('network'))
  const { result, rerender } = setup('ABC')
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
  expect(result.current).toMatchObject({
    canSubmit: false,
    errorMessage: '',
    successMessage: '',
  })
  vi.mocked(request).mockResolvedValueOnce({ valid: true })
  rerender({ value: 'ABCD' })
  await waitFor(() => expect(result.current.canSubmit).toBe(true))
  expect(request).toHaveBeenCalledTimes(2)
})
