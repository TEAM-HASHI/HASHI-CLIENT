import { expect, it, vi } from 'vitest'
import { accessTokenExpiry } from './accessTokenExpiry'
it('reads a native JWT expiry without browser globals', () => {
  const token = `header.${Buffer.from(JSON.stringify({ name: '회원', exp: 2000000000 })).toString('base64url')}.signature`
  vi.stubGlobal('atob', undefined)
  try {
    expect(accessTokenExpiry(token)).toBe(2000000000000)
  } finally {
    vi.unstubAllGlobals()
  }
})
it.each(['header.!.sig', 'header.e30.sig', 'header..sig'])(
  'treats invalid JWT expiry as stale: %s',
  (token) => {
    expect(accessTokenExpiry(token)).toBe(0)
  },
)
