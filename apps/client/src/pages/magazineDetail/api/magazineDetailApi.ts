import { isNetworkError, isTimeoutError } from 'ky'
import { checkIsRetryableStatusError } from '@/shared/api/apiError'
import { refreshExpiringAccessToken, request } from '@/shared/api/request'
import type { components } from '@/shared/api/generated/openapi'
import { getAuthSessionVersion } from '@/shared/auth/authSession'

type MagazineDetailSchema = components['schemas']['MagazineDetailResponse']

export type MagazineLikeResponse = Required<
  components['schemas']['MagazineLikeResponse']
>

export type MagazineDetailResponse = MagazineDetailSchema &
  MagazineLikeResponse &
  Required<
    Pick<
      MagazineDetailSchema,
      'title' | 'cardNewsImageUrls' | 'restaurants' | 'hashtags' | 'createdAt'
    >
  > & { likeStateUnavailable?: true }

const checkLikeResponse = (
  data: components['schemas']['MagazineLikeResponse'] | null,
  magazineId: number,
): data is MagazineLikeResponse =>
  data?.magazineId === magazineId &&
  typeof data.liked === 'boolean' &&
  typeof data.likeCount === 'number' &&
  Number.isSafeInteger(data.likeCount) &&
  data.likeCount >= 0

const checkDetailResponse = (
  data: MagazineDetailSchema | null,
  magazineId: number,
): data is MagazineDetailResponse =>
  data !== null &&
  typeof data.title === 'string' &&
  Array.isArray(data.cardNewsImageUrls) &&
  Array.isArray(data.restaurants) &&
  Array.isArray(data.hashtags) &&
  typeof data.createdAt === 'string' &&
  checkLikeResponse(data, magazineId)

export const getMagazineDetail = async (
  magazineId: number,
  signal: AbortSignal,
): Promise<MagazineDetailResponse> => {
  const sessionVersion = getAuthSessionVersion()
  let likeStateUnavailable = false
  try {
    await refreshExpiringAccessToken()
  } catch (error) {
    if (
      getAuthSessionVersion() !== sessionVersion ||
      (!checkIsRetryableStatusError(error) &&
        !isNetworkError(error) &&
        !isTimeoutError(error))
    ) {
      throw error
    }
    likeStateUnavailable = true
  }

  signal.throwIfAborted()
  if (getAuthSessionVersion() !== sessionVersion)
    throw new Error('Auth session changed before magazine detail request')
  const options = { signal, cache: 'no-store' } as const
  const data = await request<MagazineDetailSchema>(
    `/api/v1/magazines/${magazineId}`,
    {
      ...options,
      ...(likeStateUnavailable && {
        credentials: 'omit',
        headers: { Authorization: '' },
        skipTokenReissue: true,
      }),
    },
  )
  if (!checkDetailResponse(data, magazineId))
    throw new Error('Invalid magazine detail response')
  if (getAuthSessionVersion() !== sessionVersion)
    throw new Error('Auth session changed during magazine detail request')
  return likeStateUnavailable ? { ...data, likeStateUnavailable: true } : data
}

export const changeMagazineLike = async (
  magazineId: number,
  liked: boolean,
  signal?: AbortSignal,
) => {
  const data = await request<components['schemas']['MagazineLikeResponse']>(
    `/api/v1/magazines/${magazineId}/likes`,
    {
      method: liked ? 'post' : 'delete',
      credentials: 'include',
      signal,
    },
  )
  if (!checkLikeResponse(data, magazineId))
    throw new Error('Invalid magazine like response')
  return data
}
