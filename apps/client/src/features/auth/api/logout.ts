import { apiClient } from '@/shared/api/apiClient'
import { ApiError, HttpStatusError } from '@/shared/api/apiError'
import { isErrorResponse, isSuccessResponse } from '@/shared/api/types'

export const requestLogout = async (): Promise<void> => {
  const httpResponse = await apiClient('api/v1/auth/logout', {
    method: 'post',
    credentials: 'include',
  })
  let response: unknown
  try {
    response = await httpResponse.json()
  } catch (cause) {
    if (!httpResponse.ok) {
      throw new HttpStatusError(httpResponse.status, { cause })
    }
    throw new Error('Invalid API response', { cause })
  }
  if (isErrorResponse(response)) {
    // The web logout endpoint can reject an invalid or unusable refresh cookie.
    if (
      httpResponse.status === 401 &&
      ['AUTH-001', 'AUTH-002', 'AUTH-003', 'AUTH-004'].includes(response.code)
    )
      return
    throw new ApiError(response, httpResponse.status)
  }
  if (!httpResponse.ok) {
    throw new HttpStatusError(httpResponse.status, { cause: response })
  }
  if (!isSuccessResponse<null>(response)) {
    throw new Error('Invalid API response', { cause: response })
  }
}
