import { afterEach, expect, it, vi } from 'vitest'
import {
  changeMagazineLike,
  getMagazineDetail,
} from '@/pages/magazineDetail/api/magazineDetailApi'
import { HttpStatusError } from '@/shared/api/apiError'
import { refreshExpiringAccessToken, request } from '@/shared/api/request'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'

vi.mock('@/shared/api/request', () => ({
  refreshExpiringAccessToken: vi.fn(),
  request: vi.fn(),
}))
afterEach(() => {
  clearAuthSession()
  vi.resetAllMocks()
})

const detail = {
  magazineId: 1,
  liked: true,
  likeCount: 1,
  title: '제목',
  cardNewsImageUrls: [],
  restaurants: [],
  hashtags: [],
  createdAt: '2026-12-22',
}

it.each([
  null,
  { magazineId: 2, liked: true, likeCount: 3 },
  { magazineId: 1, liked: true, likeCount: -1 },
])(
  'rejects an invalid like response rather than corrupting the optimistic cache: %j',
  async (response) => {
    vi.mocked(request).mockResolvedValue(response)
    await expect(changeMagazineLike(1, true)).rejects.toThrow(
      'Invalid magazine like response',
    )
  },
)

it('does not turn a null detail response into publishing content', async () => {
  vi.mocked(request).mockResolvedValue(null)
  await expect(
    getMagazineDetail(1, new AbortController().signal),
  ).rejects.toThrow('Invalid magazine detail response')
})

it('refreshes expiring viewer credentials before reading the like state', async () => {
  const { signal } = new AbortController()
  vi.mocked(request).mockResolvedValue(detail)
  await expect(getMagazineDetail(1, signal)).resolves.toMatchObject({
    liked: true,
  })
  expect(refreshExpiringAccessToken).toHaveBeenCalledBefore(vi.mocked(request))
  expect(request).toHaveBeenCalledWith('/api/v1/magazines/1', {
    signal,
    cache: 'no-store',
  })
})

it('reads the public article without credentials when refresh temporarily fails', async () => {
  const { signal } = new AbortController()
  vi.mocked(refreshExpiringAccessToken).mockRejectedValue(
    new HttpStatusError(503),
  )
  vi.mocked(request).mockResolvedValue({ ...detail, liked: false })

  await expect(getMagazineDetail(1, signal)).resolves.toMatchObject({
    title: detail.title,
    likeStateUnavailable: true,
  })
  expect(request).toHaveBeenCalledExactlyOnceWith('/api/v1/magazines/1', {
    signal,
    cache: 'no-store',
    credentials: 'omit',
    headers: { Authorization: '' },
    skipTokenReissue: true,
  })
})

it('does not downgrade to a public read when refresh rejects the session', async () => {
  const error = new HttpStatusError(401)
  vi.mocked(refreshExpiringAccessToken).mockRejectedValue(error)
  await expect(getMagazineDetail(1, new AbortController().signal)).rejects.toBe(
    error,
  )
  expect(request).not.toHaveBeenCalled()
})

it('does not downgrade to a public read after the account changes during refresh', async () => {
  const error = new HttpStatusError(503)
  vi.mocked(refreshExpiringAccessToken).mockImplementation(async () => {
    startAuthenticatedSession('other-member')
    throw error
  })
  await expect(getMagazineDetail(1, new AbortController().signal)).rejects.toBe(
    error,
  )
  expect(request).not.toHaveBeenCalled()
})
