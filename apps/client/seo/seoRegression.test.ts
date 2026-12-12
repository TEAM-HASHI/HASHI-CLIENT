// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { renderSeoDocument } from './renderSeoDocument'
import { createHomeSeoPage } from '../src/shared/seo/pageBuilders'
import { getRouteSeoFallback } from '../src/shared/seo/routePolicy'

const template =
  '<html><head></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>'

describe('additional SEO review regressions', () => {
  it('keeps dollar replacement tokens literal in the head', () => {
    const page = createHomeSeoPage({ restaurants: [] })
    page.title = '스시 $& 바'
    const html = renderSeoDocument(template, page)
    expect(html).toContain('<title>스시 $&amp; 바</title>')
  })

  it('keeps dollar replacement tokens literal in the visible snapshot', () => {
    const page = createHomeSeoPage({ restaurants: [] })
    page.snapshot.heading = '스시 $& 바'
    const html = renderSeoDocument(template, page)
    expect(html).toContain('<h1>스시 $&amp; 바</h1>')
  })

  it.each(['/restaurants/sns-hot', '/profile/edit', '/saved/collections/1'])(
    'does not label the current develop route %s as missing',
    (path) => {
      expect(getRouteSeoFallback(path).title).not.toContain(
        '페이지를 찾을 수 없습니다',
      )
    },
  )
})

describe('map representative SEO', () => {
  it('indexes only the fixed public map overview with a canonical URL', () => {
    const page = getRouteSeoFallback('/map')
    expect(page.robots).toBe('index, follow')
    expect(page.canonical).toBe('https://www.hashi.kr/map')
    expect(page.snapshot.heading).toBe('도쿄 맛집 지도')
    expect(page.structuredData).not.toHaveLength(0)
    expect(JSON.stringify(page)).not.toMatch(
      /querySessionId|validUntil|collectionId/,
    )
  })
})
