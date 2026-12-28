import type { Options } from 'ky'

import { apiClient } from '@/shared/api/apiClient'
import { HttpStatusError } from '@/shared/api/apiError'
import { API_TIMEOUT, ApiResponseTimeoutError } from '@/shared/api/apiTimeout'

export const requestApiJson = async (path: string, options?: Options) => {
  const deadline = new AbortController()
  const signal = options?.signal
    ? AbortSignal.any([options.signal, deadline.signal])
    : deadline.signal
  // Ky's fetch timeout ends at the response headers; keep this signal active through the body read.
  const timeout = setTimeout(
    () => deadline.abort(new ApiResponseTimeoutError()),
    API_TIMEOUT,
  )

  try {
    const httpResponse = await apiClient(path, { ...options, signal })
    try {
      const body: unknown = await httpResponse.json()
      return { httpResponse, body }
    } catch (cause) {
      if (!httpResponse.ok) {
        throw new HttpStatusError(httpResponse.status, { cause })
      }
      throw new Error('Invalid API response', { cause })
    }
  } catch (error) {
    signal.throwIfAborted()
    throw error
  } finally {
    clearTimeout(timeout)
  }
}
