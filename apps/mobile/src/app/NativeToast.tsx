import { useEffect } from 'react'
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native'
import {
  CheckIcon,
  CopyIcon,
  LinkIcon,
  WarningTriangleDarkIcon,
  WarningTriangleLegacyIcon,
  WarningTriangleLightIcon,
} from '@hashi/hds-icons/native'
import { AppText } from '../shared/AppText'
import type { ActiveToast } from '../webview/useWebViewToast'

const toastIcons = {
  copy: <CopyIcon color="#fff" />,
  link: <LinkIcon />,
  check: <CheckIcon size={26} color="#32df89" />,
  note: <WarningTriangleLegacyIcon />,
  'map-toast-warning': <WarningTriangleLightIcon />,
  'search-toast-warning': <WarningTriangleLightIcon />,
  'warning-triangle-dark': <WarningTriangleDarkIcon />,
}

export const NativeToast = ({ toast }: { toast: ActiveToast }) => {
  const { icon, text } = toast

  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text)
  }, [text, toast.id])

  return (
    <View pointerEvents="none" style={styles.overlay}>
      <View style={styles.frame}>
        <View style={styles.toast}>
          {icon && <View style={styles.icon}>{toastIcons[icon]}</View>}
          <AppText
            accessibilityLiveRegion="polite"
            numberOfLines={2}
            style={styles.text}
            variant="longBody1"
          >
            {text}
          </AppText>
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
  text: { flexShrink: 1, color: '#fff' },
})
