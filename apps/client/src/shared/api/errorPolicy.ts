import { isNetworkError } from 'ky'

import { checkHasHttpStatus } from '@/shared/api/apiError'
import { checkIsApiTimeoutError } from '@/shared/api/apiTimeout'

const MAX_QUERY_RETRY_COUNT = 1

export const checkShouldRetryQuery = (failureCount: number, error: Error) => {
  if (failureCount >= MAX_QUERY_RETRY_COUNT) {
    return false
  }

  if (checkHasHttpStatus(error)) {
    return error.status >= 500
  }

  return isNetworkError(error) || checkIsApiTimeoutError(error)
}

export const checkShouldThrowQueryError = (error: Error) => {
  if (checkHasHttpStatus(error)) {
    return error.status >= 500
  }

  return true
}
