import { describe, expect, it } from 'vitest'

import {
  getInternalRedirectPath,
  getPathFromLocation,
  getRedirectToFromLocationState,
} from '@/features/auth/utils/authRedirect'

it('preserves a same-origin return path after app login', () => {
  expect(
    getInternalRedirectPath(
      'https://hashi.example/saved?sort=recent#collections',
      'https://hashi.example',
    ),
  ).toBe('/saved?sort=recent#collections')
})

it.each([
  'https://external.example',
  'https://hashi.example//external.example',
  'https://[',
])('ignores an unsafe or malformed app login return path (%s)', (target) => {
  expect(
    getInternalRedirectPath(target, 'https://hashi.example'),
  ).toBeUndefined()
})

describe('authRedirect utilities', () => {
  it('creates a redirect path from location pathname, search, and hash', () => {
    expect(
      getPathFromLocation({
        pathname: '/my-reservations',
        search: '?status=visited',
        hash: '#reservation-list',
      }),
    ).toBe('/my-reservations?status=visited#reservation-list')
  })

  it('extracts redirect path from route guard location state', () => {
    expect(
      getRedirectToFromLocationState({
        from: {
          pathname: '/restaurants/1/reservations/new',
          search: '?date=2026-07-12',
          hash: '',
        },
      }),
    ).toBe('/restaurants/1/reservations/new?date=2026-07-12')
  })

  it('ignores invalid location state', () => {
    expect(getRedirectToFromLocationState({ from: 'nope' })).toBeUndefined()
    expect(
      getRedirectToFromLocationState({
        from: {
          pathname: 'https://example.com',
        },
      }),
    ).toBeUndefined()
  })
})
