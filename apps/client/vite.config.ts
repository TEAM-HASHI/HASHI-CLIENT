import { sentryVitePlugin } from '@sentry/vite-plugin'
import { defineConfig, loadEnv } from 'vite'
import type { ConfigEnv, UserConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { seoPrerenderPlugin } from './seo/seoPrerenderPlugin'
import { alias, plugins as basePlugins } from './vite.shared'

const release =
  process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA ?? 'local'

const getManualChunk = (id: string) => {
  if (!id.includes('node_modules')) {
    return undefined
  }

  if (id.includes('/lottie-web/')) {
    return undefined
  }

  if (id.includes('/lottie-web/')) return undefined

  if (id.includes('/react/') || id.includes('/react-dom/')) {
    return 'vendor-react'
  }

  if (id.includes('/react-router/') || id.includes('/react-router-dom/')) {
    return 'vendor-router'
  }

  if (id.includes('/@sentry/')) {
    return 'vendor-sentry'
  }

  if (id.includes('/@tanstack/')) {
    return 'vendor-query'
  }

  return 'vendor'
}

export const createViteConfig = ({ command, mode }: ConfigEnv): UserConfig => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiBaseUrl =
    env.VITE_API_BASE_URL ?? process.env.VITE_API_BASE_URL ?? ''
  const isPreviewBuild = process.env.HASHI_PREVIEW_BUILD === 'true'
  const sentryAuthToken = isPreviewBuild
    ? undefined
    : process.env.SENTRY_AUTH_TOKEN

  return {
    define: {
      'import.meta.env.VITE_VERCEL_ENV': JSON.stringify(
        process.env.VERCEL_ENV ?? 'development',
      ),
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(release),
    },
    build: {
      sourcemap: sentryAuthToken ? 'hidden' : false,
      rollupOptions: {
        output: {
          manualChunks: getManualChunk,
        },
      },
    },
    resolve: {
      alias,
    },
    plugins: [
      ...basePlugins,
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          name: 'HASHI - 발견부터 예약까지',
          short_name: 'HASHI',
          description: '한국인 여행자를 위한 일본 맛집 큐레이션 및 예약 서비스',
          lang: 'ko',
          theme_color: '#273033',
          background_color: '#F2F7F9',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icons/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: '/icons/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          navigateFallback: null,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,gif,woff,woff2}'],
          globIgnores: [
            'icons/pwa-*.png',
            'assets/PretendardVariable*.woff2',
            '**/loading-animation-*.js',
            'restaurants/**/*.html',
            'magazines/index.html',
            'map/index.html',
            'public-noindex-shell.html',
            'private-noindex-shell.html',
            '404.html',
            'robots.txt',
            'sitemap.xml',
          ],
          runtimeCaching: [
            {
              urlPattern: ({ request, sameOrigin, url }) =>
                sameOrigin &&
                request.destination === 'font' &&
                /^\/assets\/PretendardVariable(?:\.subset\.\d+)?-[\w-]+\.woff2$/.test(
                  url.pathname,
                ),
              handler: 'CacheFirst',
              options: {
                cacheName: 'hashi-web-fonts',
                cacheableResponse: { statuses: [200] },
                expiration: {
                  maxEntries: 96,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
          ],
        },
      }),
      ...(command === 'build' && !isPreviewBuild
        ? [seoPrerenderPlugin({ apiBaseUrl })]
        : []),
      ...(sentryAuthToken
        ? [
            sentryVitePlugin({
              org: process.env.SENTRY_ORG!,
              project: process.env.SENTRY_PROJECT!,
              authToken: sentryAuthToken,
              release: { name: release },
              sourcemaps: {
                filesToDeleteAfterUpload: ['./dist/**/*.map'],
              },
            }),
          ]
        : []),
    ],
  }
}

export default defineConfig(createViteConfig)
