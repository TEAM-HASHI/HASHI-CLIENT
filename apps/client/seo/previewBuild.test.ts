// @vitest-environment node
import { sentryVitePlugin } from '@sentry/vite-plugin'
import { resolveConfig } from 'vite'
import { afterEach, expect, it, vi } from 'vitest'
import { createViteConfig } from '../vite.config'

vi.mock('@sentry/vite-plugin', () => ({ sentryVitePlugin: vi.fn(() => ({})) }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

it.each([
  { preview: 'true', sourcemap: false, uploads: 0, prerenders: false },
  { preview: undefined, sourcemap: 'hidden', uploads: 1, prerenders: true },
] as const)(
  'skips SEO and Sentry build work only in Preview (flag: $preview)',
  async ({ preview, sourcemap, uploads, prerenders }) => {
    vi.stubEnv('SENTRY_AUTH_TOKEN', 'test-token')
    vi.stubEnv('HASHI_PREVIEW_BUILD', preview)

    const config = await resolveConfig(
      {
        ...createViteConfig({ command: 'build', mode: 'production' }),
        configFile: false,
      },
      'build',
    )

    expect(config.build?.sourcemap).toBe(sourcemap)
    expect(sentryVitePlugin).toHaveBeenCalledTimes(uploads)
    expect(
      config.plugins.some(({ name }) => name === 'hashi-seo-prerender'),
    ).toBe(prerenders)
  },
)
