// @vitest-environment node

import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'
import { ROUTES } from '../src/app/router/path'
import { getRouteSeoFallback } from '../src/shared/seo/routePolicy'

interface VercelConfig {
  cleanUrls?: boolean
  rewrites?: Array<{ destination: string; source: string }>
  trailingSlash?: boolean
}

const indexableRoutes = [
  { destination: '/index.html', source: '/' },
  { destination: '/map/index.html', source: '/map' },
  {
    destination: '/restaurants/sns-hot/index.html',
    source: '/restaurants/sns-hot',
  },
  {
    destination: '/restaurants/hashi-pick/index.html',
    source: '/restaurants/hashi-pick',
  },
  {
    destination: '/restaurants/popular/index.html',
    source: '/restaurants/popular',
  },
  { destination: '/magazines/index.html', source: '/magazines' },
  {
    destination: '/restaurants/:restaurantId/menus/:menuId/index.html',
    source: '/restaurants/:restaurantId/menus/:menuId',
  },
  {
    destination: '/restaurants/:restaurantId/index.html',
    source: '/restaurants/:restaurantId',
  },
]

const publicNoindexRoutes = [
  '/search',
  '/restaurants/today',
  '/coming-soon',
  '/magazines/:magazineId',
]

const privateNoindexRoutes = [
  '/notifications',
  '/friend-invite',
  '/notification-settings',
  '/restaurants/:restaurantId/reviews/new',
  '/reviews/:reviewId/edit',
  '/reviews/:reviewId/report',
  '/reviews/:reviewId',
  '/restaurants/:restaurantId/reservations/new',
  '/reservations/anywhere',
  '/reservations/request',
  '/reservations/:reservationId/alternatives',
  '/reservations/:reservationId',
  '/reservations/:reservationId/failure',
  '/reservations/:reservationId/payment',
  '/my-reviews',
  '/saved',
  '/mypage',
  '/mypage/recent-restaurants',
  '/my-reservations',
  '/profile/new',
  '/withdrawal',
  '/login-required',
  '/oauth/callback/kakao',
]

describe('Vercel SEO routing', () => {
  it('maps canonical indexable URLs to generated directory index documents', async () => {
    const config = JSON.parse(
      await readFile(resolve(process.cwd(), '../../vercel.json'), 'utf8'),
    ) as VercelConfig
    const rewrites = config.rewrites ?? []

    expect(config.cleanUrls).toBe(false)
    expect(config.trailingSlash).toBe(false)
    expect(rewrites).not.toContainEqual({
      destination: '/',
      source: '/(.*)',
    })

    indexableRoutes.forEach((rewrite) => {
      expect(rewrites).toContainEqual(rewrite)
    })
  })

  it('routes known SPA pages to generated noindex shell documents', async () => {
    const config = JSON.parse(
      await readFile(resolve(process.cwd(), '../../vercel.json'), 'utf8'),
    ) as VercelConfig
    const rewrites = config.rewrites ?? []

    publicNoindexRoutes.forEach((source) => {
      expect(rewrites).toContainEqual({
        destination: '/public-noindex-shell.html',
        source,
      })
    })
    privateNoindexRoutes.forEach((source) => {
      expect(rewrites).toContainEqual({
        destination: '/private-noindex-shell.html',
        source,
      })
    })
  })
})

it('serves every current app route instead of falling through to the server 404', async () => {
  const config = JSON.parse(
    await readFile(resolve(process.cwd(), '../../vercel.json'), 'utf8'),
  ) as VercelConfig
  for (const pattern of Object.values(ROUTES)) {
    const pathname = pattern.replace(/:[^/]+/g, '123')
    const rewrite = config.rewrites?.find(({ source }) =>
      new RegExp('^' + source.replace(/:[^/]+/g, '[^/]+') + '$').test(pathname),
    )
    expect(rewrite, pathname).toBeDefined()
    const page = getRouteSeoFallback(pathname)
    expect(page.title, pathname).not.toContain('페이지를 찾을 수 없습니다')
    if (page.robots === 'index, follow') {
      expect(rewrite?.destination, pathname).not.toContain('noindex-shell')
    }
  }
})
