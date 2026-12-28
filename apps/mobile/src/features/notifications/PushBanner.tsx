import { Pressable, StyleSheet, Text, View } from 'react-native'
import { pushInbox } from './pushInbox'
import { usePushBanner } from './usePushBanner'

export const PushBanner = ({ top = 8 }: { top?: number }) => {
  const banner = usePushBanner()
  if (!banner) return null
  return (
    <View style={[styles.banner, { top }]} accessibilityLiveRegion="polite">
      <Pressable
        accessibilityRole="button"
        onPress={pushInbox.tapBanner}
        style={styles.open}
      >
        <Text style={styles.label}>새로운 소식이 도착했어요</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="알림 배너 닫기"
        onPress={pushInbox.dismissBanner}
        style={styles.dismiss}
      >
        <Text style={styles.close}>닫기</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    zIndex: 2,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#272f32',
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  open: {
    flex: 1,
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  label: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  dismiss: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    paddingRight: 16,
  },
  close: { color: '#ffffff', fontSize: 13 },
})
