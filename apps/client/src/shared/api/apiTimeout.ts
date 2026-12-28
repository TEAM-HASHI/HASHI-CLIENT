import { isTimeoutError } from 'ky'

export const API_TIMEOUT = 10_000

export class ApiResponseTimeoutError extends Error {
  constructor() {
    super('API response timed out')
    this.name = 'ApiResponseTimeoutError'
  }
}

export const checkIsApiTimeoutError = (error: unknown) =>
  error instanceof ApiResponseTimeoutError || isTimeoutError(error)
