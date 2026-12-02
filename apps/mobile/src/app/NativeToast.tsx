import { useEffect } from 'react'
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SvgXml } from 'react-native-svg'
import { nativeIconXml } from '@hashi/hds-icons/native'
import type { ActiveToast } from '../webview/useWebViewToast'

export const NativeToast = ({ toast }: { toast: ActiveToast }) => {
  const { icon, text } = toast
  const iconSize = icon === 'copy' || icon === 'link' ? 24 : 26

  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text)
  }, [text, toast.id])

  return (
    <View pointerEvents="none" style={styles.overlay}>
      <View style={styles.frame}>
        <View style={styles.toast}>
          {icon && (
            <View style={styles.icon}>
              <SvgXml
                accessible={false}
                width={iconSize}
                height={iconSize}
                xml={nativeIconXml[icon]}
                color={icon === 'check' ? '#32df89' : '#fff'}
              />
            </View>
          )}
          <Text
            accessibilityLiveRegion="polite"
            numberOfLines={2}
            style={styles.text}
          >
            {text}
          </Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 32,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 1,
  },
  frame: { width: '100%', maxWidth: 430, paddingHorizontal: 20 },
  toast: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(29, 29, 29, 0.7)',
    borderRadius: 10,
  },
  icon: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flexShrink: 1, color: '#fff', fontSize: 15, lineHeight: 22.5 },
})
