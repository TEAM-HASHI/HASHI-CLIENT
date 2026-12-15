import { describe, expect, it } from 'vitest'

import { ROUTES } from '@/app/router/path'
import { getAllowedProfileNewRedirectPath } from '@/pages/profileNew/utils/profileNewRedirect'

describe('profileNewRedirect utils', () => {
  it('allows onboarding continuation routes with search and hash', () => {
    expect(
      getAllowedProfileNewRedirectPath(
        '/restaurants/1/reviews/new?reservationId=1#review-form',
      ),
    ).toBe('/restaurants/1/reviews/new?reservationId=1#review-form')
  })

  it('allows review login returns only for a matching restaurant, today or map', () => {
    for (const path of ['/restaurants/9', '/restaurants/today', ROUTES.map]) {
      const destination = path + '?reviewRestaurantId=9'
      expect(getAllowedProfileNewRedirectPath(destination)).toBe(destination)
    }
    expect(
      getAllowedProfileNewRedirectPath('/restaurants/8?reviewRestaurantId=9'),
    ).toBe(ROUTES.home)
    expect(
      getAllowedProfileNewRedirectPath(
        '/restaurants/today?reviewRestaurantId=0',
      ),
    ).toBe(ROUTES.home)
  })

  it('falls back to home for unsupported, external, or protocol-relative redirect values', () => {
    expect(getAllowedProfileNewRedirectPath(ROUTES.withdrawal)).toBe(
      ROUTES.home,
    )
    expect(
      getAllowedProfileNewRedirectPath('https://example.com/reviews/new'),
    ).toBe(ROUTES.home)
    expect(getAllowedProfileNewRedirectPath('//example.com/reviews/new')).toBe(
      ROUTES.home,
    )
    expect(getAllowedProfileNewRedirectPath(null)).toBe(ROUTES.home)
  })
})
