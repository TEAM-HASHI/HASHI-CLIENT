const { readFileSync, writeFileSync } = require('node:fs')

const file = process.argv[2]
if (!file) throw new Error('Preview Vercel config path is required')
const config = JSON.parse(readFileSync(file, 'utf8'))

if (!Array.isArray(config.rewrites) || config.rewrites.length === 0) {
  throw new Error('Expected the existing HASHI route rewrites')
}

// Preview serves the existing SPA shell, including unknown routes handled by React Router.
config.rewrites = [
  ...config.rewrites.map((rewrite) => ({
    ...rewrite,
    destination: '/index.html',
  })),
  { source: '/(.*)', destination: '/index.html' },
]
config.headers = [
  ...(config.headers ?? []),
  {
    source: '/(.*)',
    headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
  },
]

writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`)
