import { describe, expect, it, vi } from 'vitest'

import {
  getNavigationTarget,
  getWebUrl,
  openWebViewLink,
} from './webviewNavigation'

describe('WebView navigation boundaries', () => {
  it('rejects invalid, credential-bearing and non-HTTPS entry URLs', () => {
    expect(getWebUrl(' https://qa.hashi.kr ')).toBe('https://qa.hashi.kr/')
    for (const value of [
      undefined,
      '',
      'not a URL',
      'javascript:alert(1)',
      'http://example.com',
      'https://user:password@example.com',
    ]) {
      expect(getWebUrl(value)).toBeNull()
    }
  })

  it('keeps only same-origin HTTPS navigation inside the WebView', () => {
    const origin = 'https://qa.hashi.kr'
    expect(
      getNavigationTarget('https://qa.hashi.kr/restaurants/1', origin),
    ).toBe('internal')
    expect(getNavigationTarget('https://qa.hashi.kr.evil.test/', origin)).toBe(
      'external',
    )
    expect(getNavigationTarget('https://qa.hashi.kr@evil.test/', origin)).toBe(
      'blocked',
    )
  })

  it('allows browser/contact links but blocks executable and local-file schemes', () => {
    const origin = 'https://qa.hashi.kr'
    for (const url of [
      'https://maps.google.com',
      'tel:0312345678',
      'mailto:help@hashi.kr',
    ]) {
      expect(getNavigationTarget(url, origin)).toBe('external')
    }
    for (const url of [
      'javascript:alert(1)',
      'file:///etc/passwd',
      'intent://example',
      'http://qa.hashi.kr',
      'invalid',
    ]) {
      expect(getNavigationTarget(url, origin)).toBe('blocked')
    }
  })
})

describe('opening HASHI contact links', () => {
  const origin = 'https://qa.hashi.kr'
  const channel = 'https://pf.kakao.com/_xlgHwX'
  const chat = 'kakaoplus://plusfriend/chat/_xlgHwX'

  it.each([channel, 'http://pf.kakao.com/_xlgHwX'])(
    'opens KakaoTalk first for %s',
    async (url) => {
      const openUrl = vi.fn(async () => {})
      expect(getNavigationTarget(url, origin)).toBe('external')
      await openWebViewLink(url, origin, openUrl)
      expect(openUrl.mock.calls).toEqual([[chat]])
    },
  )

  it('falls back to HTTPS, even when the original web link was HTTP', async () => {
    const openUrl = vi
      .fn(async () => {})
      .mockRejectedValueOnce(new Error('No handler installed'))

    await openWebViewLink('http://pf.kakao.com/_xlgHwX', origin, openUrl)

    expect(openUrl.mock.calls).toEqual([[chat], [channel]])
  })

  it('leaves other web links alone and does not accept raw app links', async () => {
    const openUrl = vi.fn(async () => {})
    const otherChannel = 'https://pf.kakao.com/_other'

    await openWebViewLink(otherChannel, origin, openUrl)
    await openWebViewLink(chat, origin, openUrl)
    await openWebViewLink('http://pf.kakao.com/_other', origin, openUrl)

    expect(openUrl.mock.calls).toEqual([[otherChannel]])
  })
})
