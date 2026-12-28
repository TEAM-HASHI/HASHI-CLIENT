import { readFileSync } from 'node:fs'
import { URL } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

import appConfig from '../../../app.json'
import { listenForReviewSignInLink } from './reviewSignInLink'

const reviewUrl = 'https://www.hashi.kr/app-review/sign-in'

const setup = (initialUrl = Promise.resolve<string | null>(null)) => {
  const open = vi.fn()
  const remove = vi.fn()
  let listener: ((event: { url: string }) => void) | undefined
  const stop = listenForReviewSignInLink(
    {
      getInitialURL: () => initialUrl,
      addEventListener: (event, handler) => {
        expect(event).toBe('url')
        listener = handler
        return { remove }
      },
    },
    open,
  )
  return { open, remove, stop, emit: (url: string) => listener?.({ url }) }
}

describe('review sign-in link', () => {
  it('opens on a cold start', async () => {
    const { open } = setup(Promise.resolve(reviewUrl))
    await Promise.resolve()
    expect(open).toHaveBeenCalledOnce()
  })

  it('opens on an incoming URL without repeating the pending initial link', async () => {
    const { open, emit } = setup(Promise.resolve(reviewUrl))
    emit(reviewUrl)
    await Promise.resolve()
    expect(open).toHaveBeenCalledOnce()
  })

  it.each([
    'https://hashi.kr/app-review/sign-in',
    'http://www.hashi.kr/app-review/sign-in',
    'https://www.hashi.kr.example.com/app-review/sign-in',
    'https://www.hashi.kr/notifications',
    'https://www.hashi.kr/app-review/sign-in/extra',
    'https://www.hashi.kr/app-review/sign-in?next=/mypage',
    'https://www.hashi.kr/app-review/sign-in#token',
  ])('does not open for %s', async (url) => {
    const { open, emit } = setup(Promise.resolve(url))
    emit(url)
    await Promise.resolve()
    expect(open).not.toHaveBeenCalled()
  })

  it('cleans up the listener and ignores a pending initial link after cleanup', async () => {
    const { open, emit, remove, stop } = setup(Promise.resolve(reviewUrl))
    stop()
    emit(reviewUrl)
    await Promise.resolve()
    expect(remove).toHaveBeenCalledOnce()
    expect(open).not.toHaveBeenCalled()
  })

  it('can still open from an event if the initial URL could not be read', async () => {
    const { open, emit } = setup(Promise.reject(new Error('unavailable')))
    await Promise.resolve()
    emit(reviewUrl)
    expect(open).toHaveBeenCalledOnce()
  })

  it('uses the same host and exact path in the app and iOS association file', () => {
    const { hostname, pathname } = new URL(reviewUrl)
    expect(appConfig.expo.ios.associatedDomains).toContain(
      `applinks:${hostname}`,
    )
    expect(appConfig.expo.android.intentFilters).toContainEqual(
      expect.objectContaining({
        autoVerify: true,
        data: [{ scheme: 'https', host: hostname, path: pathname }],
      }),
    )
    const aasa = JSON.parse(
      readFileSync(
        new URL(
          '../../../../client/public/.well-known/apple-app-site-association',
          import.meta.url,
        ),
        'utf8',
      ),
    )
    expect(aasa.applinks.details).toEqual([
      {
        appIDs: [`R5BRJDY9T3.${appConfig.expo.ios.bundleIdentifier}`],
        components: [{ '/': pathname }],
      },
    ])
  })

  it('declares the Android app package and a SHA-256 signing fingerprint', () => {
    const assetLinks = JSON.parse(
      readFileSync(
        new URL(
          '../../../../client/public/.well-known/assetlinks.json',
          import.meta.url,
        ),
        'utf8',
      ),
    )
    expect(assetLinks).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: appConfig.expo.android.package,
          sha256_cert_fingerprints: [
            expect.stringMatching(/^(?:[\dA-F]{2}:){31}[\dA-F]{2}$/),
          ],
        },
      },
    ])
  })
})
