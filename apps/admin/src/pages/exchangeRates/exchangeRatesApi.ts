import type { components } from '@/shared/api/generated/openapi'
import { request } from '@/shared/api/request'

type CorrectionBody =
  components['schemas']['AdminExchangeRateCorrectionRequest']
type History = components['schemas']['AdminExchangeRateHistoryResponse']
type Revision = components['schemas']['AdminExchangeRateRevisionResponse']

const path = '/api/v1/admin/exchange-rates/jpy'

export const exchangeRatesApi = {
  history: (page: number, signal: AbortSignal) =>
    request<History>(`${path}/history`, {
      searchParams: { page, size: 20 },
      signal,
    }),
  correct: ({
    appliedDate,
    body,
  }: {
    appliedDate: string
    body: CorrectionBody
  }) =>
    request<Revision>(`${path}/${encodeURIComponent(appliedDate)}`, {
      method: 'put',
      json: body,
      retry: 0,
    }),
}
