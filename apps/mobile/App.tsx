import { useEffect, useState } from 'react'
import {
  Animated,
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'
import { WebView } from 'react-native-webview'
import { ANDROID_NATIVE_INSETS_USER_AGENT } from '@hashi/mobile-webview-protocol'
import {
  APP_SESSION_HANDOFF_ENDED,
  APP_SESSION_HANDOFF_USER_AGENT,
  APPLE_AUTH_USER_AGENT,
  ACCOUNT_WITHDRAWAL_USER_AGENT,
  APPLE_ONBOARDING_USER_AGENT,
} from '@hashi/mobile-webview-protocol/auth'
import {
  ATOMIC_TABS_USER_AGENT,
  CHROME_USER_AGENT,
  HOME_HEADER_PASSTHROUGH_USER_AGENT,
} from '@hashi/mobile-webview-protocol/chrome'
import {
  TOAST_ARTWORK_USER_AGENT,
  TOAST_DARK_WARNING_USER_AGENT,
  TOAST_USER_AGENT,
} from '@hashi/mobile-webview-protocol/toast'

import { AppSplash } from './src/app/AppSplash'
import { NativeToast } from './src/app/NativeToast'
import { appleLoginAvailable } from './src/features/auth/nativeAppAuth'
import { ReviewSignInEntry } from './src/features/auth/ReviewSignInEntry'
import { BACK_PREVIEW_USER_AGENT } from './src/navigation/useBackPreview'
import { useDeviceNavigation } from './src/navigation/useDeviceNavigation'
import { NativeChrome } from './src/navigation/NativeChrome'
import { useNativeChrome } from './src/navigation/useNativeChrome'
import { getHttpsUrl } from './src/shared/getHttpsUrl'
import { useAppAuthBridge } from './src/webview/useAppAuthBridge'
import { useAppWebView } from './src/webview/useAppWebView'
import { useWebViewToast } from './src/webview/useWebViewToast'
import {
  NOTIFICATION_USER_AGENT,
  NOTIFICATION_CONSENT_USER_AGENT,
} from '@hashi/mobile-webview-protocol/notifications'
import { useNativeNotifications } from './src/features/notifications/useNativeNotifications'
import { useNotificationBridge } from './src/webview/useNotificationBridge'
import { PUSH_USER_AGENT } from '@hashi/mobile-webview-protocol/push'
import { usePushBridge } from './src/webview/usePushBridge'
import { PushBanner } from './src/features/notifications/PushBanner'
import { getWebViewTextScaleScript } from './src/webview/webviewTextScale'

const WEB_URL = getHttpsUrl(process.env.EXPO_PUBLIC_WEB_URL)
const WEB_ORIGIN = WEB_URL ? new URL(WEB_URL).origin : null
// WKWebView's application-name suffix is fixed when the native view is created.
const endSessionHandoffScript = WEB_ORIGIN
  ? `if (location.origin === ${JSON.stringify(WEB_ORIGIN)}) { window.${APP_SESSION_HANDOFF_ENDED} = true; } true;`
  : undefined
const tabsUserAgent = Platform.OS === 'ios' ? ` ${ATOMIC_TABS_USER_AGENT}` : ''
const insetsUserAgent =
  Platform.OS === 'android' ? ` ${ANDROID_NATIVE_INSETS_USER_AGENT}` : ''
const appleAuthUserAgent = appleLoginAvailable
  ? ` ${APPLE_AUTH_USER_AGENT} ${APPLE_ONBOARDING_USER_AGENT} ${ACCOUNT_WITHDRAWAL_USER_AGENT}`
  : ''

export const App = () => {
  const [webViewSession, setWebViewSession] = useState(0)
  return (
    <SafeAreaProvider>
      <AppScreen
        key={webViewSession}
        recoverSessionHandoff={webViewSession > 0}
      />
      <ReviewSignInEntry
        onSignedIn={() => setWebViewSession((value) => value + 1)}
      />
    </SafeAreaProvider>
  )
}

const AppScreen = ({
  recoverSessionHandoff,
}: {
  recoverSessionHandoff: boolean
}) => {
  const [sessionHandoffEnded, setSessionHandoffEnded] = useState(false)
  const { bottom } = useSafeAreaInsets()
  const { ref: authView, onMessage: onAuthMessage } = useAppAuthBridge(WEB_URL)
  useNativeNotifications()
  const onNotificationMessage = useNotificationBridge(WEB_URL, authView)
  const pushBridge = usePushBridge(WEB_URL, authView)
  const { fontScale } = useWindowDimensions()
  const textScaleScript =
    Platform.OS === 'ios' && WEB_URL
      ? getWebViewTextScaleScript(WEB_URL, fontScale)
      : undefined
  useEffect(() => {
    if (textScaleScript) authView.current?.injectJavaScript(textScaleScript)
  }, [authView, textScaleScript])
  const { request, hasError, retry, handlers } = useAppWebView(WEB_URL)
  const {
    reset,
    onMessage: onNavigationMessage,
    getCurrentLocation,
    clearPreviewHistory,
    previewSurface,
    previewScene,
    previewHolding,
    previewVisibility,
    previewHeight,
    previewOffset,
    onPreviewImageLoad,
    onPreviewLayout,
    onChromeReady,
    gestureHandlers,
  } = useDeviceNavigation(WEB_URL, hasError, authView)
  const chrome = useNativeChrome(WEB_URL, authView, getCurrentLocation)
  const webViewToast = useWebViewToast(WEB_URL)
  const onIosChromeReady = Platform.OS === 'ios' ? onChromeReady : undefined
  const safeAreaScript =
    appleLoginAvailable && WEB_ORIGIN
      ? `(() => {
          if (location.origin !== ${JSON.stringify(WEB_ORIGIN)}) return;
          const apply = () => document.documentElement.style.setProperty(
            '--app-ios-native-safe-area-bottom', ${JSON.stringify(`${bottom}px`)}
          );
          if (document.documentElement) apply();
          else document.addEventListener('DOMContentLoaded', apply, { once: true });
        })(); true;`
      : undefined

  const documentStartScript =
    [
      safeAreaScript,
      textScaleScript,
      sessionHandoffEnded ? endSessionHandoffScript : undefined,
    ]
      .filter(Boolean)
      .join('\n') || undefined
  const sessionHandoffUserAgent = recoverSessionHandoff
    ? ` ${APP_SESSION_HANDOFF_USER_AGENT}`
    : ''

  useEffect(() => {
    if (safeAreaScript) authView.current?.injectJavaScript(safeAreaScript)
  }, [authView, safeAreaScript])

  return (
    <>
      <SafeAreaView style={styles.screen}>
        <StatusBar barStyle="dark-content" />
        {!WEB_URL ? (
          <View style={styles.message}>
            <Text style={styles.title}>웹 주소를 확인해주세요</Text>
            <Text style={styles.description}>
              EXPO_PUBLIC_WEB_URL에 HTTPS 주소를 설정한 뒤 앱을 다시
              실행해주세요.
            </Text>
          </View>
        ) : (
          <View
            style={[styles.content, styles.viewport]}
            onLayout={onPreviewLayout}
          >
            <View
              ref={previewSurface}
              collapsable={false}
              style={[styles.content, styles.surface]}
            >
              <View style={styles.content} {...gestureHandlers}>
                <WebView<unknown>
                  ref={authView}
                  key={request.attempt}
                  style={styles.content}
                  source={{ uri: request.uri }}
                  originWhitelist={['*']}
                  contentInsetAdjustmentBehavior="never"
                  automaticallyAdjustContentInsets={false}
                  injectedJavaScriptBeforeContentLoaded={documentStartScript}
                  mixedContentMode="never"
                  applicationNameForUserAgent={`HASHIApp/1 HASHINavigation/1 HASHINavigation/2 ${NOTIFICATION_USER_AGENT} ${NOTIFICATION_CONSENT_USER_AGENT} ${PUSH_USER_AGENT} ${CHROME_USER_AGENT} ${HOME_HEADER_PASSTHROUGH_USER_AGENT} ${TOAST_USER_AGENT} ${TOAST_ARTWORK_USER_AGENT} ${TOAST_DARK_WARNING_USER_AGENT}${BACK_PREVIEW_USER_AGENT}${tabsUserAgent}${insetsUserAgent}${appleAuthUserAgent}${sessionHandoffUserAgent}`}
                  onMessage={(event) => {
                    onAuthMessage(event, () => {
                      if (
                        recoverSessionHandoff &&
                        !sessionHandoffEnded &&
                        endSessionHandoffScript
                      ) {
                        setSessionHandoffEnded(true)
                        authView.current?.injectJavaScript(
                          endSessionHandoffScript,
                        )
                      }
                      clearPreviewHistory()
                      pushBridge.clearPending()
                    })
                    pushBridge.onMessage(event)
                    onNotificationMessage(event)
                    onNavigationMessage(event)
                    chrome.onMessage(event)
                    webViewToast.onMessage(event)
                  }}
                  allowsBackForwardNavigationGestures={false}
                  {...handlers}
                  onLoad={
                    textScaleScript
                      ? () =>
                          authView.current?.injectJavaScript(textScaleScript)
                      : undefined
                  }
                  onLoadStart={() => {
                    pushBridge.reset()
                    chrome.reset()
                    webViewToast.reset()
                  }}
                  renderError={() => <View />}
                />
                {chrome.slots.header && !hasError && (
                  <NativeChrome
                    key={chrome.slots.header.model.kind}
                    offer={chrome.slots.header}
                    send={chrome.send}
                    onChromeReady={onIosChromeReady}
                  />
                )}
              </View>
              {/* Capture the tabs, but keep them outside the gesture surface. */}
              {chrome.slots.tabs && !hasError && (
                <NativeChrome
                  offer={chrome.slots.tabs}
                  send={chrome.send}
                  onChromeReady={onIosChromeReady}
                />
              )}
            </View>
            {previewScene && !hasError && (
              <Animated.View
                key={previewScene.id}
                accessibilityElementsHidden
                pointerEvents={previewHolding ? 'auto' : 'none'}
                style={[
                  StyleSheet.absoluteFill,
                  styles.viewport,
                  {
                    // Clip only the source bar so destination tabs stay in the preview until handoff.
                    bottom: previewScene.barHeight,
                    opacity: previewVisibility,
                  },
                ]}
              >
                <Image
                  accessible={false}
                  onLoad={() => onPreviewImageLoad(previewScene.id, 'before')}
                  resizeMode="stretch"
                  source={{ uri: previewScene.before }}
                  style={[styles.backPreview, { height: previewHeight }]}
                />
                <Animated.Image
                  accessible={false}
                  onLoad={() => onPreviewImageLoad(previewScene.id, 'current')}
                  resizeMode="stretch"
                  source={{ uri: previewScene.current }}
                  style={[
                    styles.backPreview,
                    {
                      height: previewHeight,
                      transform: [{ translateX: previewOffset }],
                    },
                  ]}
                />
              </Animated.View>
            )}
            {!hasError && webViewToast.toast && (
              <NativeToast toast={webViewToast.toast} />
            )}
            <PushBanner top={webViewToast.toast && !hasError ? 104 : 8} />
            {hasError && (
              <View style={[StyleSheet.absoluteFill, styles.message]}>
                <Text style={styles.title}>화면을 불러오지 못했어요</Text>
                <Text style={styles.description}>
                  네트워크 연결을 확인한 뒤 다시 시도해주세요.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.retry,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    chrome.reset()
                    reset()
                    webViewToast.reset()
                    retry()
                  }}
                >
                  <Text style={styles.retryLabel}>다시 시도</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      </SafeAreaView>
      <AppSplash />
    </>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#ffffff' },
  content: { flex: 1 },
  viewport: { overflow: 'hidden' },
  surface: { backgroundColor: '#ffffff' },
  backPreview: { position: 'absolute', top: 0, left: 0, width: '100%' },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#272f32',
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    color: '#5c7682',
    textAlign: 'center',
  },
  retry: {
    minHeight: 48,
    paddingHorizontal: 24,
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: '#272f32',
  },
  retryLabel: { color: '#ffffff', fontSize: 16 },
  pressed: { opacity: 0.7 },
})
