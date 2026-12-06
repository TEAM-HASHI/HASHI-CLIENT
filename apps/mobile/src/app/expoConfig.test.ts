import { afterEach, expect, it, vi } from 'vitest'

import createExpoConfig from '../../app.config'

const config = { name: 'HASHI', slug: 'hashi-mobile' }
const context = {
  config,
  projectRoot: '/project',
  staticConfigPath: '/project/app.json',
  packageJsonPath: '/project/package.json',
}

afterEach(() => vi.unstubAllEnvs())

it('rejects a missing Kakao key only when the build requires it', () => {
  vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', ' ')
  for (const profile of [undefined, 'testflight']) {
    vi.stubEnv('EAS_BUILD_PROFILE', profile)
    expect(() => createExpoConfig(context)).not.toThrow()
  }

  for (const profile of ['development', 'ios-qa', 'android-qa']) {
    vi.stubEnv('EAS_BUILD_PROFILE', profile)
    expect(() => createExpoConfig(context)).toThrow(
      'EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY',
    )
  }
})
