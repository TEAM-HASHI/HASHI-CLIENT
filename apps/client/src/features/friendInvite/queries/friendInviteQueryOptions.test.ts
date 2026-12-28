import { describe, expect, it, vi } from 'vitest'

import { friendInviteQueryKeys } from '@/features/friendInvite/queries/friendInviteQueryKeys'
import { myInviteQueryOptions } from '@/features/friendInvite/queries/friendInviteQueryOptions'

vi.mock('@/features/friendInvite/api/getMyInvite', () => ({
  getMyInvite: vi.fn(),
}))

describe('myInviteQueryOptions', () => {
  it('splits the key by auth session version', () => {
    expect(friendInviteQueryKeys.myInvite(3)).toEqual([
      'friendInvite',
      3,
      'myInvite',
    ])
    expect(myInviteQueryOptions(1).queryKey).not.toEqual(
      myInviteQueryOptions(2).queryKey,
    )
  })
})
