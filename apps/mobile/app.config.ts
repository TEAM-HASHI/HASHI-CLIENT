import type { ConfigContext, ExpoConfig } from 'expo/config'

export default ({ config }: ConfigContext): Partial<ExpoConfig> => {
  const nativeAppKey = process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY?.trim()
  const iosReleaseVersion = process.env.HASHI_IOS_RELEASE_VERSION
  // Profile env is available during local config resolution, unlike EAS_BUILD_PROFILE.
  const buildProfile = iosReleaseVersion
    ? 'ios-production'
    : process.env.EAS_BUILD_PROFILE
  if (
    (buildProfile === 'development' ||
      buildProfile === 'ios-qa' ||
      buildProfile === 'android-qa' ||
      buildProfile === 'android-play-closed' ||
      buildProfile === 'ios-production') &&
    !nativeAppKey
  ) {
    throw new Error(
      `EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY is required for the ${buildProfile} build.`,
    )
  }
  const plugins = [...(config.plugins ?? [])]
  if (nativeAppKey) {
    plugins.push([
      '@react-native-kakao/core',
      {
        nativeAppKey,
        android: { authCodeHandlerActivity: true },
        ios: { handleKakaoOpenUrl: true },
      },
    ])
  }
  return {
    ...config,
    ...(iosReleaseVersion ? { version: iosReleaseVersion } : {}),
    plugins,
  }
}
