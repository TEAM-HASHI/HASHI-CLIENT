import { expect, it } from 'vitest'

import { getHttpsUrl } from './getHttpsUrl'

it('normalizes HTTPS URLs and rejects invalid, credential-bearing or non-HTTPS URLs', () => {
  expect(getHttpsUrl(' https://qa.hashi.kr ')).toBe('https://qa.hashi.kr/')
  for (const value of [
    undefined,
    '',
    'not a URL',
    'javascript:alert(1)',
    'http://example.com',
    'https://user:password@example.com',
  ]) {
    expect(getHttpsUrl(value)).toBeNull()
  }
})
