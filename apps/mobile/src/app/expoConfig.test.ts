import { afterEach, expect, it, vi } from 'vitest'

import createExpoConfig from '../../app.config'
import easConfig from '../../eas.json'
import firebaseConfig from '../../firebase.json'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { isAppleLoginEnabled } from '../features/auth/appleLoginConfig'

const config = { name: 'HASHI', slug: 'hashi-mobile', version: '0.1.0' }
const context = {
  config,
  projectRoot: '/project',
  staticConfigPath: '/project/app.json',
  packageJsonPath: '/project/package.json',
}

afterEach(() => vi.unstubAllEnvs())

it('uses the same Android default channel for Expo and Firebase manifests', () => {
  const configured = createExpoConfig(context)
  const plugin = configured.plugins?.find(
    (value) => Array.isArray(value) && value[0] === 'expo-notifications',
  ) as [string, { defaultChannel: string }]
  expect(
    (firebaseConfig['react-native'] as Record<string, unknown>)
      .messaging_android_notification_channel_id,
  ).toBe(plugin[1].defaultChannel)
})

it('excludes unconfigured Firebase modules from native autolinking', () => {
  const source = readFileSync(
    new URL('../../react-native.config.js', import.meta.url),
    'utf8',
  )
  const evaluate = (env: Record<string, string>) => {
    const context = { module: { exports: {} }, process: { env } }
    runInNewContext(source, context)
    return context.module.exports as {
      dependencies: Record<string, { platforms: Record<string, null> }>
    }
  }
  const disabled = evaluate({}).dependencies
  expect(disabled['@react-native-firebase/app'].platforms).toEqual({
    ios: null,
    android: null,
  })
  const android = evaluate({
    EAS_BUILD_PLATFORM: 'android',
    GOOGLE_SERVICES_JSON: '/secure/android.json',
  }).dependencies
  expect(android['@react-native-firebase/app'].platforms).toEqual({ ios: null })
  expect(android['@react-native-firebase/messaging'].platforms).toEqual({
    ios: null,
  })
})

it('enables Firebase only for configured native targets while preserving existing plugins', () => {
  vi.stubEnv('EAS_BUILD_PROFILE', undefined)
  vi.stubEnv('HASHI_IOS_RELEASE_VERSION', undefined)
  vi.stubEnv('GOOGLE_SERVICES_JSON', undefined)
  vi.stubEnv('GOOGLE_SERVICE_INFO_PLIST', undefined)
  const current = { ...context, config: { ...config, plugins: ['expo-font'] } }
  expect(createExpoConfig(current).extra?.notificationPushPlatforms).toEqual([])
  vi.stubEnv('GOOGLE_SERVICES_JSON', '/secure/google-services.json')
  vi.stubEnv('GOOGLE_SERVICE_INFO_PLIST', '/secure/GoogleService-Info.plist')
  const enabled = createExpoConfig(current)
  expect(enabled.android?.googleServicesFile).toBe(
    '/secure/google-services.json',
  )
  expect(enabled.ios?.googleServicesFile).toBe(
    '/secure/GoogleService-Info.plist',
  )
  expect(enabled.extra?.notificationPushPlatforms).toEqual(['ios', 'android'])
  expect(enabled.plugins).toContain('expo-font')
  expect(enabled.plugins).toContain('@react-native-firebase/app')
  expect(enabled.plugins).toContain('@react-native-firebase/messaging')
  expect(enabled.plugins).toContainEqual([
    'expo-notifications',
    {
      defaultChannel: 'hashi',
      sounds: [],
      enableRemoteNotifications: true,
      enableBackgroundRemoteNotifications: true,
    },
  ])
})

it('does not enable Firebase for an unconfigured platform', () => {
  vi.stubEnv('EAS_BUILD_PROFILE', undefined)
  vi.stubEnv('HASHI_IOS_RELEASE_VERSION', undefined)
  vi.stubEnv('GOOGLE_SERVICES_JSON', '/secure/google-services.json')
  vi.stubEnv('GOOGLE_SERVICE_INFO_PLIST', undefined)
  vi.stubEnv('EAS_BUILD_PLATFORM', 'ios')
  expect(createExpoConfig(context).extra?.notificationPushPlatforms).toEqual([])
  vi.stubEnv('EAS_BUILD_PLATFORM', 'android')
  expect(createExpoConfig(context).extra?.notificationPushPlatforms).toEqual([
    'android',
  ])
})

it('rejects a missing Kakao key only when the build requires it', () => {
  vi.stubEnv('EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY', ' ')
  for (const profile of [undefined, 'testflight']) {
    vi.stubEnv('EAS_BUILD_PROFILE', profile)
    expect(() => createExpoConfig(context)).not.toThrow()
  }

  for (const profile of [
    'development',
    'ios-qa',
    'ios-qa-testflight',
    'android-qa',
    'android-play-closed',
    'android-production',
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

it.each(['https://dev-api.hashi.kr', 'https://api.hashi.kr/'])(
  'enables Apple login only for opted-in iOS on %s',
  (url) => {
    expect(isAppleLoginEnabled('ios', '1', url)).toBe(true)
    expect(isAppleLoginEnabled('android', '1', url)).toBe(false)
    expect(isAppleLoginEnabled('web', '1', url)).toBe(false)
    expect(isAppleLoginEnabled('ios', undefined, url)).toBe(false)
    expect(isAppleLoginEnabled('ios', '0', url)).toBe(false)
  },
)

it.each([
  undefined,
  'http://api.hashi.kr',
  'https://api.hashi.kr:8443',
  'https://api.hashi.kr.example.com',
  'https://dev-api.hashi.kr.example.com',
])('blocks Apple login on an unapproved API origin: %s', (url) => {
  expect(isAppleLoginEnabled('ios', '1', url)).toBe(false)
})

it('enables Apple login in the iOS release build with production web and API', () => {
  const env = easConfig.build['ios-production'].ios.env
  expect(env.EXPO_PUBLIC_WEB_URL).toBe('https://www.hashi.kr')
  expect(env.EXPO_PUBLIC_API_URL).toBe('https://api.hashi.kr')
  expect(
    isAppleLoginEnabled(
      'ios',
      env.EXPO_PUBLIC_APPLE_LOGIN_ENABLED,
      env.EXPO_PUBLIC_API_URL,
    ),
  ).toBe(true)
})
