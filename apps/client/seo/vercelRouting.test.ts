// @vitest-environment node

import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'
import { ROUTES } from '../src/app/router/path'
import { getRouteSeoFallback } from '../src/shared/seo/routePolicy'

interface VercelConfig {
  cleanUrls?: boolean
  headers?: Array<{
    source: string
    headers: Array<{ key: string; value: string }>
  }>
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
  it('serves the review Universal Link association as static JSON', async () => {
    const path = '/.well-known/apple-app-site-association'
    const config = JSON.parse(
      await readFile(resolve(process.cwd(), '../../vercel.json'), 'utf8'),
    ) as VercelConfig
    const association = JSON.parse(
      await readFile(resolve(process.cwd(), `public${path}`), 'utf8'),
    )

    expect(config.headers).toContainEqual({
      source: path,
      headers: [{ key: 'Content-Type', value: 'application/json' }],
    })
    expect(config.rewrites?.some(({ source }) => source === path)).toBe(false)
    expect(association.applinks.details).toHaveLength(1)
  })

  it('serves Android App Links as static JSON instead of a page shell', async () => {
    const path = '/.well-known/assetlinks.json'
    const config = JSON.parse(
      await readFile(resolve(process.cwd(), '../../vercel.json'), 'utf8'),
    ) as VercelConfig
    const statements = JSON.parse(
      await readFile(resolve(process.cwd(), `public${path}`), 'utf8'),
    )

    expect(config.headers).toContainEqual({
      source: path,
      headers: [{ key: 'Content-Type', value: 'application/json' }],
    })
    expect(config.rewrites?.some(({ source }) => source === path)).toBe(false)
    expect(statements).toContainEqual({
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'kr.hashi.app',
        sha256_cert_fingerprints: [
          expect.stringMatching(/^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/),
        ],
      },
    })
  })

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
