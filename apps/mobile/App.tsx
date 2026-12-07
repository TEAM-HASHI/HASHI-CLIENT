import {
  Animated,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { WebView } from 'react-native-webview'

import { AppSplash } from './src/app/AppSplash'
import { BACK_PREVIEW_USER_AGENT } from './src/navigation/useBackPreview'
import { useDeviceNavigation } from './src/navigation/useDeviceNavigation'
import { getHttpsUrl } from './src/shared/getHttpsUrl'
import { useAppAuthBridge } from './src/webview/useAppAuthBridge'
import { useAppWebView } from './src/webview/useAppWebView'

const WEB_URL = getHttpsUrl(process.env.EXPO_PUBLIC_WEB_URL)

export const App = () => {
  const { ref: authView, onMessage: onAuthMessage } = useAppAuthBridge(WEB_URL)
  const { request, hasError, retry, handlers } = useAppWebView(WEB_URL)
  const {
    reset,
    onMessage: onNavigationMessage,
    clearPreviewHistory,
    previewSurface,
    previewScene,
    previewHolding,
    previewBarHeight,
    previewVisibility,
    previewHeight,
    previewOffset,
    onPreviewImageLoad,
    onPreviewLayout,
    gestureHandlers,
  } = useDeviceNavigation(WEB_URL, hasError, authView)

  return (
    <SafeAreaProvider>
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
            {...gestureHandlers}
          >
            <View
              ref={previewSurface}
              collapsable={false}
              style={[styles.content, styles.surface]}
            >
              <WebView<unknown>
                ref={authView}
                key={request.attempt}
                style={styles.content}
                source={{ uri: request.uri }}
                originWhitelist={['*']}
                contentInsetAdjustmentBehavior="never"
                automaticallyAdjustContentInsets={false}
                mixedContentMode="never"
                applicationNameForUserAgent={`HASHIApp/1 HASHINavigation/1 HASHINavigation/2${BACK_PREVIEW_USER_AGENT}`}
                onMessage={(event) => {
                  onAuthMessage(event, clearPreviewHistory)
                  onNavigationMessage(event)
                }}
                allowsBackForwardNavigationGestures={false}
                {...handlers}
                renderError={() => <View />}
              />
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
                    bottom: Math.max(previewScene.barHeight, previewBarHeight),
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
                    reset()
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
    </SafeAreaProvider>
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
