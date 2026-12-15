/* global process, module */
// Keep an app without Firebase files buildable; JS configuration alone does not stop autolinking.
const ios = !!process.env.GOOGLE_SERVICE_INFO_PLIST?.trim()
const android = !!process.env.GOOGLE_SERVICES_JSON?.trim()
const target =
  process.env.EAS_BUILD_PLATFORM ?? process.env.HASHI_NATIVE_PLATFORM
const enabled =
  target === 'ios' ? ios : target === 'android' ? android : ios && android
const platforms = {
  ...(!enabled || !ios ? { ios: null } : {}),
  ...(!enabled || !android ? { android: null } : {}),
}

module.exports = {
  dependencies: {
    '@react-native-firebase/app': { platforms: { ...platforms } },
    '@react-native-firebase/messaging': { platforms: { ...platforms } },
  },
}
