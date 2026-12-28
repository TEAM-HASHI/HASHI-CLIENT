import { beforeEach, describe, expect, it, vi } from 'vitest'

import { request } from '@/shared/api/request'

import { getMyInvite } from '@/features/friendInvite/api/getMyInvite'

vi.mock('@/shared/api/request', () => ({
  request: vi.fn(),
}))

const mockRequest = vi.mocked(request)

describe('getMyInvite', () => {
  beforeEach(() => {
    mockRequest.mockReset()
  })

  it('returns inviteCode and inviteLink', async () => {
    mockRequest.mockResolvedValue({
      inviteCode: 'HASHI7A2',
      inviteLink: 'https://hashi.kr/?inviteCode=HASHI7A2',
    })

    await expect(getMyInvite()).resolves.toEqual({
      inviteCode: 'HASHI7A2',
      inviteLink: 'https://hashi.kr/?inviteCode=HASHI7A2',
    })
    expect(mockRequest).toHaveBeenCalledWith('/api/v1/users/me/invite')
  })

  it.each([
    ['data is null', null],
    ['inviteCode is missing', { inviteLink: 'https://hashi.kr' }],
    ['inviteLink is missing', { inviteCode: 'HASHI7A2' }],
    ['inviteCode is empty', { inviteCode: '', inviteLink: 'https://hashi.kr' }],
  ])('throws when %s', async (_, response) => {
    mockRequest.mockResolvedValue(response)

    await expect(getMyInvite()).rejects.toThrow(
      '친구 초대 응답에 유효한 inviteCode 또는 inviteLink가 없습니다.',
    )
  })
})
