import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ExchangeRatesPage } from '@/pages/exchangeRates/ExchangeRatesPage'
import {
  getSeoulDate,
  toCorrection,
} from '@/pages/exchangeRates/exchangeRateForm'
import { request } from '@/shared/api/request'

vi.mock('@/shared/api/request', () => ({ request: vi.fn() }))
const api = vi.mocked(request)
afterEach(() => api.mockReset())

describe('exchange rate admin', () => {
  it('validates against the Seoul calendar, quote date, and decimal precision', () => {
    expect(getSeoulDate(new Date('2026-12-15T15:30:00Z'))).toBe('2026-12-16')
    expect(
      toCorrection('2026-12-16', '2026-12-15', '932.1234', '2026-12-16'),
    ).toEqual({
      appliedDate: '2026-12-16',
      body: { quotedDate: '2026-12-15', krwPer100Jpy: 932.1234 },
    })
    expect(
      toCorrection('2026-12-16', '2026-12-17', '1', '2026-12-16'),
    ).toBeNull()
    expect(
      toCorrection('2026-12-17', '2026-12-16', '1', '2026-12-16'),
    ).toBeNull()
    expect(
      toCorrection('2026-12-16', '2026-12-16', '1.12345', '2026-12-16'),
    ).toBeNull()
    expect(
      toCorrection('2026-12-16', '2026-12-16', '0', '2026-12-16'),
    ).toBeNull()
  })

  it('loads history and sends a correction only after confirmation', async () => {
    api.mockResolvedValue({
      revisions: [{ id: 1, source: 'BANK' }],
      totalPages: 1,
    })
    const user = userEvent.setup()
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <ExchangeRatesPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('은행 고시')).toBeVisible()
    await user.type(screen.getByLabelText('100엔당 원화'), '932.5')
    await user.click(screen.getByRole('button', { name: '보정 확인' }))
    expect(api).toHaveBeenCalledTimes(1)
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '보정 적용',
      }),
    )
    expect(await screen.findByText('환율을 보정했습니다.')).toBeVisible()
    expect(api).toHaveBeenCalledWith(
      `/api/v1/admin/exchange-rates/jpy/${getSeoulDate()}`,
      {
        method: 'put',
        json: { quotedDate: getSeoulDate(), krwPer100Jpy: 932.5 },
        retry: 0,
      },
    )
  })
})
