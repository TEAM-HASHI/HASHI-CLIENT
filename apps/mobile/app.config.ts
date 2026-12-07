import type { ConfigContext, ExpoConfig } from 'expo/config'

export default ({ config }: ConfigContext): Partial<ExpoConfig> => {
  const nativeAppKey = process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY?.trim()
  // EAS reads app config locally before loading the preview environment.
  const buildProfile = process.env.EAS_BUILD_PROFILE
  if (
    (buildProfile === 'development' ||
      buildProfile === 'ios-qa' ||
      buildProfile === 'android-qa') &&
    !nativeAppKey
  ) {
    throw new Error(
      'EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY is required for login test builds.',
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
    plugins,
  }
}
