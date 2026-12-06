import type { components } from '@/shared/api/generated/openapi'
import { request } from '@/shared/api/request'

type FriendInviteResponse = components['schemas']['FriendInviteResponse']

type MyInvite = {
  inviteCode: string
  inviteLink: string
}

export const getMyInvite = async (): Promise<MyInvite> => {
  const response = await request<FriendInviteResponse>(
    '/api/v1/users/me/invite',
  )

  if (!response?.inviteCode || !response.inviteLink) {
    throw new Error(
      '친구 초대 응답에 유효한 inviteCode 또는 inviteLink가 없습니다.',
    )
  }

  return {
    inviteCode: response.inviteCode,
    inviteLink: response.inviteLink,
  }
}
