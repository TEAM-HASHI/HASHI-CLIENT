import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import { MY_INFO_QUERY_KEY } from '@/features/user'
import { ProfileEditPage } from '@/pages/profileEdit/ProfileEditPage'
import { request } from '@/shared/api/request'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))

afterEach(() => {
  cleanup()
  clearAuthSession()
  vi.resetAllMocks()
})

it('preserves edited fields when a background refetch fails under the global error boundary policy', async () => {
  startAuthenticatedSession('test-token')
  let failRefetch = false
  vi.mocked(request).mockImplementation(async () => {
    if (failRefetch) throw new Error('Profile refetch failed')
    return {
      nickname: '하시',
      nameEng: 'HASHI',
      birthDate: '1998-05-12',
      phone: '01012345678',
      email: 'hashi@example.com',
      profileImageUrl: null,
    }
  })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, throwOnError: true } },
  })
  const router = createMemoryRouter([
    { path: '/', element: <ProfileEditPage />, errorElement: <p>오류 화면</p> },
  ])
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await screen.findByRole('textbox', { name: '생년월일' })
  expect(
    screen.queryByRole('textbox', { name: '초대자 코드 (선택)' }),
  ).not.toBeInTheDocument()
  fireEvent.change(screen.getByRole('textbox', { name: '생년월일' }), {
    target: { value: '19990101' },
  })
  failRefetch = true
  await act(async () => {
    await client.invalidateQueries({ queryKey: MY_INFO_QUERY_KEY })
  })
  await waitFor(() =>
    expect(client.getQueryState(MY_INFO_QUERY_KEY)?.status).toBe('error'),
  )
  expect(screen.queryByText('오류 화면')).not.toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: '생년월일' })).toHaveValue(
    '1999/01/01',
  )
  expect(screen.getByRole('button', { name: '완료' })).toBeEnabled()

  const phoneNumber = screen.getByLabelText('휴대폰 번호')
  fireEvent.change(phoneNumber, { target: { value: '0101' } })
  fireEvent.blur(phoneNumber)
  expect(screen.getByText('올바른 휴대폰 번호를 입력해 주세요.')).toBeVisible()
  expect(screen.getByRole('button', { name: '완료' })).toBeDisabled()
})

it.each([
  {
    phone: '01098765432',
    expectedBody: { birthDate: '1999-01-01', phone: '01098765432' },
  },
  { phone: '01012345678', expectedBody: { birthDate: '1999-01-01' } },
])(
  'requires phone verification after editing the input to $phone',
  async ({ phone, expectedBody }) => {
    startAuthenticatedSession('test-token')
    const sms = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})
    try {
      vi.mocked(request).mockImplementation(async (path, options) => {
        if (path === '/api/v1/users/me')
          return {
            nickname: '하시',
            birthDate: '1998-05-12',
            phone: '01012345678',
            email: 'hashi@example.com',
            phoneVerificationEnabled: true,
          }
        if (path.endsWith('/availability'))
          return { phone: { available: true } }
        if (path.endsWith('/challenges'))
          return {
            challengeId: 'member-challenge',
            recipient: '1666-3538',
            text: 'HASHI test',
            expiresInSeconds: 300,
          }
        if (path.endsWith('/confirm')) return { verified: true }
        if (path === 'api/v1/users/me' && options?.method === 'patch')
          return null
        throw Error(`Unexpected path: ${path}`)
      })
      const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      })
      const router = createMemoryRouter([
        { path: '/', element: <ProfileEditPage /> },
        { path: '/mypage', element: <p>마이 화면</p> },
      ])
      render(
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      )

      fireEvent.change(
        await screen.findByRole('textbox', { name: '생년월일' }),
        {
          target: { value: '19990101' },
        },
      )
      const save = screen.getByRole('button', { name: '완료' })
      expect(save).toBeEnabled()

      const phoneInput = screen.getByLabelText('휴대폰 번호')
      fireEvent.change(phoneInput, { target: { value: '' } })
      fireEvent.change(phoneInput, { target: { value: phone } })
      fireEvent.blur(phoneInput)
      expect(save).toBeDisabled()
      const issue = screen.getByRole('button', { name: '인증하기' })
      await waitFor(() => expect(issue).toBeEnabled())
      fireEvent.click(issue)
      const confirm = await screen.findByRole('button', { name: '인증 확인' })
      expect(save).toBeDisabled()
      expect(sms).toHaveBeenCalledOnce()
      fireEvent.click(confirm)
      await waitFor(() => expect(save).toBeEnabled())
      expect(request).toHaveBeenCalledWith(
        'api/v1/users/me/phone/challenges',
        expect.objectContaining({ json: { phone } }),
      )
      expect(request).toHaveBeenCalledWith(
        'api/v1/users/me/phone/confirm',
        expect.objectContaining({
          json: { phone, challengeId: 'member-challenge' },
        }),
      )
      expect(request).not.toHaveBeenCalledWith(
        'api/v1/users/me',
        expect.objectContaining({ method: 'patch' }),
      )
      fireEvent.click(save)
      await screen.findByText('마이 화면')
      expect(request).toHaveBeenCalledWith(
        'api/v1/users/me',
        expect.objectContaining({ method: 'patch', json: expectedBody }),
      )
    } finally {
      sms.mockRestore()
    }
  },
)
