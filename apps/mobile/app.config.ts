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
      buildProfile === 'ios-qa-testflight' ||
      buildProfile === 'android-qa' ||
      buildProfile === 'android-play-closed' ||
      buildProfile === 'android-production' ||
      buildProfile === 'ios-production') &&
    !nativeAppKey
  ) {
    throw new Error(
      `EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY is required for the ${buildProfile} build.`,
    )
  }
  const plugins = [...(config.plugins ?? [])]
  const googleServicesJson = process.env.GOOGLE_SERVICES_JSON?.trim()
  const googleServiceInfoPlist = process.env.GOOGLE_SERVICE_INFO_PLIST?.trim()
  const buildPlatform =
    process.env.EAS_BUILD_PLATFORM ?? process.env.HASHI_NATIVE_PLATFORM
  const enableFirebase =
    buildPlatform === 'ios'
      ? !!googleServiceInfoPlist
      : buildPlatform === 'android'
        ? !!googleServicesJson
        : !!googleServicesJson && !!googleServiceInfoPlist
  const notificationPushPlatforms = enableFirebase
    ? [
        ...(googleServiceInfoPlist ? ['ios'] : []),
        ...(googleServicesJson ? ['android'] : []),
      ]
    : []
  plugins.push([
    'expo-notifications',
    {
      defaultChannel: 'hashi',
      sounds: [],
      enableRemoteNotifications: enableFirebase,
      enableBackgroundRemoteNotifications: enableFirebase,
    },
  ])
  if (enableFirebase) {
    plugins.push(
      '@react-native-firebase/app',
      '@react-native-firebase/messaging',
    )
    const propertyIndex = plugins.findIndex(
      (plugin) =>
        Array.isArray(plugin) && plugin[0] === 'expo-build-properties',
    )
    const properties = plugins[propertyIndex]
    if (Array.isArray(properties)) {
      const options = (properties[1] ?? {}) as { ios?: Record<string, unknown> }
      plugins[propertyIndex] = [
        'expo-build-properties',
        { ...options, ios: { ...options.ios, useFrameworks: 'dynamic' } },
      ]
    } else {
      plugins.push([
        'expo-build-properties',
        { ios: { useFrameworks: 'dynamic' } },
      ])
    }
  }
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
    android: {
      ...config.android,
      ...(googleServicesJson ? { googleServicesFile: googleServicesJson } : {}),
    },
    ios: {
      ...config.ios,
      ...(googleServiceInfoPlist
        ? { googleServicesFile: googleServiceInfoPlist }
        : {}),
    },
    extra: { ...config.extra, notificationPushPlatforms },
    plugins,
  }
}
