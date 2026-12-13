// @vitest-environment node
import { sentryVitePlugin } from '@sentry/vite-plugin'
import { afterEach, expect, it, vi } from 'vitest'
import { createViteConfig } from '../vite.config'

vi.mock('@sentry/vite-plugin', () => ({ sentryVitePlugin: vi.fn(() => ({})) }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

it.each([
  { skip: 'true', sourcemap: false, uploads: 0 },
  { skip: undefined, sourcemap: 'hidden', uploads: 1 },
] as const)(
  'skips release upload only when explicitly disabled (flag: $skip)',
  ({ skip, sourcemap, uploads }) => {
    vi.stubEnv('SENTRY_AUTH_TOKEN', 'test-token')
    vi.stubEnv('HASHI_SKIP_SENTRY_UPLOAD', skip)

    const config = createViteConfig({ command: 'build', mode: 'production' })

    expect(config.build?.sourcemap).toBe(sourcemap)
    expect(sentryVitePlugin).toHaveBeenCalledTimes(uploads)
  },
)
