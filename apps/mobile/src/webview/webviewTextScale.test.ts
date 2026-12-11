import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'
import { getWebViewTextScaleScript } from './webviewTextScale'

const webUrl = 'https://hashi.example/saved'

const createDocument = (origin: string, mainFrame = true) => {
  const setProperty = vi.fn()
  const toggleAttribute = vi.fn()
  const window = { top: {} }
  if (mainFrame) window.top = window
  const document = {
    documentElement: { style: { setProperty }, toggleAttribute },
  }
  return {
    context: { document, window, location: { origin } },
    setProperty,
    toggleAttribute,
  }
}

it('updates the same document and restores the default display scale', () => {
  const { context, setProperty, toggleAttribute } = createDocument(
    new URL(webUrl).origin,
  )

  for (const scale of [1.35, 0.9, Number.NaN]) {
    runInNewContext(getWebViewTextScaleScript(webUrl, scale), context)
  }

  expect(setProperty.mock.calls).toEqual([
    ['--hashi-ios-webview-text-scale', '1.35'],
    ['--hashi-ios-webview-text-scale', '1'],
    ['--hashi-ios-webview-text-scale', '1'],
  ])
  expect(toggleAttribute.mock.calls.map(([, enabled]) => enabled)).toEqual([
    true,
    false,
    false,
  ])
})

it.each([
  ['https://other.example', true],
  [new URL(webUrl).origin, false],
])(
  'does not change other origins or subframes (%s, %s)',
  (origin, mainFrame) => {
    const { context, setProperty } = createDocument(origin, mainFrame)
    runInNewContext(getWebViewTextScaleScript(webUrl, 1.35), context)
    expect(setProperty).not.toHaveBeenCalled()
  },
)
