import { afterEach, expect, it, vi } from 'vitest'

import createExpoConfig from '../../app.config'

const config = { name: 'HASHI', slug: 'hashi-mobile', version: '0.1.0' }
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

  for (const profile of [
    'development',
    'ios-qa',
    'android-qa',
    'android-play-closed',
    'ios-production',
  ]) {
    vi.stubEnv('EAS_BUILD_PROFILE', profile)
    expect(() => createExpoConfig(context)).toThrow(
      'EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY',
    )
  }
})

it('uses the release version only for the iOS production configuration', () => {
  vi.stubEnv('EAS_BUILD_PROFILE', undefined)
  vi.stubEnv('HASHI_IOS_RELEASE_VERSION', undefined)
  vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', 'test-native-key')
  expect(createExpoConfig(context).version).toBe('0.1.0')

  vi.stubEnv('HASHI_IOS_RELEASE_VERSION', '1.0')
  expect(createExpoConfig(context).version).toBe('1.0')

  vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', ' ')
  expect(() => createExpoConfig(context)).toThrow(
    'EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY',
  )
})
