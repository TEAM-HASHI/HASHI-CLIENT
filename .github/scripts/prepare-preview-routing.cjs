const { readFileSync, writeFileSync } = require('node:fs')

const file = process.argv[2]
if (!file) throw new Error('Preview Vercel config path is required')
const config = JSON.parse(readFileSync(file, 'utf8'))

if (!Array.isArray(config.rewrites) || config.rewrites.length === 0) {
  throw new Error('Expected the existing HASHI route rewrites')
}

const qaHost = process.env.PREVIEW_HOST
if (!qaHost || !/^[a-z0-9-]+\.vercel\.app$/.test(qaHost)) {
  throw new Error('Expected the planning QA Vercel hostname')
}

const qaSessionRoutes = [
  '/api/v1/auth/kakao/login',
  '/api/v1/auth/me',
  '/api/v1/auth/reissue',
  '/api/v1/auth/logout',
  '/api/v1/users/availability',
  '/api/v1/users/onboarding',
  '/api/v1/users/onboarding/:path*',
  '/api/v1/uploads/presigned-urls',
].map((source) => ({
  source,
  has: [{ type: 'host', value: qaHost }],
  destination: `https://dev-api.hashi.kr${source}`,
}))

// Preview serves the existing SPA shell, including unknown routes handled by React Router.
config.rewrites = [
  ...qaSessionRoutes,
  ...config.rewrites.map((rewrite) => ({
    ...rewrite,
    destination: '/index.html',
  })),
  { source: '/(.*)', destination: '/index.html' },
]
config.headers = [
  ...(config.headers ?? []),
  ...qaSessionRoutes.map(({ source, has }) => ({
    source,
    has,
    headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
  })),
  {
    source: '/(.*)',
    headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
  },
]

writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`)
