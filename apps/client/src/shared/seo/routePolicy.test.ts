import { describe, expect, it } from 'vitest'

import { getRouteSeoFallback } from '@/shared/seo/routePolicy'

describe('getRouteSeoFallback', () => {
  it.each([
    '/',
    '/restaurants/hashi-pick',
    '/restaurants/popular',
    '/restaurants/sns-hot',
    '/map',
    '/magazines',
  ])('keeps an indexable fallback for %s', (pathname) => {
    expect(getRouteSeoFallback(pathname).robots).toBe('index, follow')
  })

  it.each(['/restaurants/123', '/restaurants/123/menus/10'])(
    'keeps a valid dynamic route noindex until API data is ready for %s',
    (pathname) => {
      expect(getRouteSeoFallback(pathname)).toMatchObject({
        canonical: `https://www.hashi.kr${pathname}`,
        robots: 'noindex, follow',
      })
    },
  )

  it.each(['/search', '/restaurants/today', '/coming-soon', '/magazines/10'])(
    'uses noindex, follow for public utility route %s',
    (pathname) => {
      expect(getRouteSeoFallback(pathname).robots).toBe('noindex, follow')
    },
  )

  it.each([
    '/saved',
    '/notifications',
    '/reservations/42/payment',
    '/friend-invite',
    '/notification-settings',
    '/mypage',
    '/mypage/recent-restaurants',
    '/profile/new',
    '/restaurants/10/reservations/new',
    '/reservations/10/failure',
    '/reservations/10/payment',
    '/reviews/20/edit',
    '/reviews/20/report',
    '/oauth/callback/kakao',
  ])('uses noindex, nofollow for private route %s', (pathname) => {
    expect(getRouteSeoFallback(pathname)).toMatchObject({
      title: 'HASHI',
      canonical: `https://www.hashi.kr${pathname}`,
      robots: 'noindex, nofollow',
    })
  })

  it('uses not-found metadata for unknown paths and non-positive IDs', () => {
    expect(getRouteSeoFallback('/unknown')).toMatchObject({
      robots: 'noindex, nofollow',
      title: '페이지를 찾을 수 없습니다 | HASHI',
    })
    expect(getRouteSeoFallback('/restaurants/0').robots).toBe(
      'noindex, nofollow',
    )
  })
})
