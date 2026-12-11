// @vitest-environment node

import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

interface HeaderRule {
  source: string
  has?: Array<{ type: string; value?: string }>
  headers: Array<{ key: string; value: string }>
}

const readRobotsRules = async () => {
  const config = JSON.parse(
    await readFile(resolve(process.cwd(), '../../vercel.json'), 'utf8'),
  ) as { headers?: HeaderRule[] }
  return (config.headers ?? []).filter((rule) =>
    rule.headers.some(({ key }) => key.toLowerCase() === 'x-robots-tag'),
  )
}

describe('QA domain indexing policy', () => {
  it.each([
    'hashi-client-qa-gyeongbinmins-projects.vercel.app',
    'mobile-qa.hashi.kr',
  ])('applies noindex to every path on %s', async (host) => {
    const rule = (await readRobotsRules()).find((rule) =>
      rule.has?.some(
        ({ type, value }) =>
          type === 'host' &&
          typeof value === 'string' &&
          new RegExp(value).test(host),
      ),
    )
    expect(rule, host).toBeDefined()
    expect(rule?.source).toBe('/(.*)')
    expect(rule?.headers).toContainEqual({
      key: 'X-Robots-Tag',
      value: 'noindex',
    })
  })

  it.each([
    'www.hashi.kr',
    'hashi.kr',
    'admin.hashi.kr',
    'mobile.hashi.kr',
    'mobile-qa.hashi.kr.example.com',
    'not-mobile-qa.hashi.kr',
    'mobile-qaXhashiXkr',
    'hashi-client-qa-gyeongbinmins-projects.vercel.app.example.com',
  ])('never applies the QA robots header to %s', async (host) => {
    for (const rule of await readRobotsRules()) {
      const conditions = rule.has ?? []
      expect(conditions.some(({ type }) => type === 'host')).toBe(true)
      expect(
        conditions.every(
          ({ type, value }) =>
            type === 'host' &&
            typeof value === 'string' &&
            new RegExp(value).test(host),
        ),
      ).toBe(false)
    }
  })
})
