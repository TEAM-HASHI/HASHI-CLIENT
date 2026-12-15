import { afterEach, expect, it, vi } from 'vitest'
import { AppSessionExpired } from './appAuthSession'
import { createAppAuthApi } from './appAuthApi'

afterEach(() => vi.unstubAllGlobals())
it('includes the installation header when revoking an app session', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: null })),
    )
  vi.stubGlobal('fetch', fetchMock)
  const id = '0e2bea9b-9727-48b7-9a5e-acbd890d85e9'
  await createAppAuthApi('https://api.example.test').logout('refresh', id)
  expect(fetchMock).toHaveBeenCalledWith(
    new URL('https://api.example.test/api/v1/auth/app/logout'),
    expect.objectContaining({
      headers: { 'Content-Type': 'application/json', 'X-Installation-Id': id },
      body: JSON.stringify({ refreshToken: 'refresh' }),
      credentials: 'omit',
    }),
  )
})

it('rejects a logout 401 instead of confirming device unlink', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
  )
  await expect(
    createAppAuthApi('https://api.example.test').logout(
      'refresh',
      '0e2bea9b-9727-48b7-9a5e-acbd890d85e9',
    ),
  ).rejects.toBeInstanceOf(AppSessionExpired)
})
