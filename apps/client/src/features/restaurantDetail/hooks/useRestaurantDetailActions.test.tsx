import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useRestaurantDetailActions } from '@/features/restaurantDetail/hooks/useRestaurantDetailActions'

const { navigate, location } = vi.hoisted(() => ({
  navigate: vi.fn(),
  location: { pathname: '/restaurants/10', search: '', state: null as unknown },
}))

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
  useLocation: () => location,
}))
vi.mock('@/shared/hooks', () => ({
  useAuthStatus: () => ({ isAuthenticated: true }),
}))
vi.mock('@/features/auth/hooks/useKakaoOAuthStart', () => ({
  useKakaoOAuthStart: () => ({ startKakaoOAuth: vi.fn() }),
}))
vi.mock(
  '@/features/restaurantDetail/hooks/useRestaurantReviewWriteNavigation',
  () => ({ useRestaurantReviewWriteNavigation: () => ({}) }),
)

const prefill = {
  restaurantId: '10',
  guests: { adult: 2, teen: 0, child: 0 },
  date: '2030-08-01',
  time: '18:00',
}

const renderActions = (restaurantId: string) =>
  renderHook(() =>
    useRestaurantDetailActions({
      menuDetailSource: 'detail',
      restaurantId,
      activeTab: 'home',
      onReviewUnavailable: vi.fn(),
    } as unknown as Parameters<typeof useRestaurantDetailActions>[0]),
  )

const pressReservation = (restaurantId: string) =>
  renderActions(restaurantId).result.current.onPressReservation()

describe('useRestaurantDetailActions reservation', () => {
  beforeEach(() => {
    navigate.mockReset()
    location.state = null
  })

  it('forwards the prefill to the reservation form for the same restaurant', () => {
    location.state = { reservationPrefill: prefill }
    pressReservation('10')

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      '/restaurants/10/reservations/new',
      { state: { reservationPrefill: prefill } },
    )
  })

  it.each([
    ['another restaurant', { reservationPrefill: prefill }, '11'],
    ['no prefill', null, '10'],
    [
      'an invalid prefill',
      { reservationPrefill: { restaurantId: '10' } },
      '10',
    ],
  ])('navigates without state for %s', (_, state, restaurantId) => {
    location.state = state
    pressReservation(restaurantId)

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      `/restaurants/${restaurantId}/reservations/new`,
    )
  })
})

describe('useRestaurantDetailActions menu item', () => {
  beforeEach(() => {
    navigate.mockReset()
    location.state = null
  })

  it('carries the prefill to the menu detail for the same restaurant', () => {
    location.state = { reservationPrefill: prefill }
    renderActions('10').result.current.onPressMenuItem('5')

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      '/restaurants/10/menus/5',
      { state: { source: 'detail', reservationPrefill: prefill } },
    )
  })

  it('keeps only the source state without a prefill', () => {
    renderActions('10').result.current.onPressMenuItem('5')

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      '/restaurants/10/menus/5',
      { state: { source: 'detail' } },
    )
  })
})
