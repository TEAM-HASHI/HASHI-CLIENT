import { request } from '@/shared/api/request'
import type { components, paths } from '@/shared/api/generated/openapi'

type UserQuery = NonNullable<
  paths['/api/v1/admin/users']['get']['parameters']['query']
>
export type AdminUserSort = NonNullable<UserQuery['sort']>
export type ListAdminUsersQuery = UserQuery &
  Required<Pick<UserQuery, 'sort' | 'page' | 'size'>>
export type AdminUser = components['schemas']['AdminUserResponse']
export type AdminUserListData = components['schemas']['AdminUserListResponse']

export const getAdminUsers = (params: ListAdminUsersQuery) => {
  const keyword = params.keyword?.trim()

  return request<AdminUserListData>('/api/v1/admin/users', {
    searchParams: {
      sort: params.sort,
      ...(keyword ? { keyword } : {}),
      page: params.page,
      size: params.size,
    },
  })
}
