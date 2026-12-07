import { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import {
  HomeIcon,
  MapIcon,
  MyIcon,
  MyReservationIcon,
  SaveIcon,
  SearchIcon,
} from '@hashi/hds-icons/native'
import {
  TAB_IDS,
  TAB_LABELS,
  type ChromeAction,
  type ChromeOffer,
} from '@hashi/mobile-webview-protocol/chrome'

const tabIcons = {
  home: HomeIcon,
  save: SaveIcon,
  map: MapIcon,
  mypage: MyIcon,
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const logo = require('../../assets/navigation/hashi-logo.png')

const SavedHeaderTitle = () => {
  const { fontScale } = useWindowDimensions()

  return (
    <Text
      accessibilityRole="header"
      // Keep the web baseline on iOS without disabling larger accessibility text.
      allowFontScaling={Platform.OS !== 'ios' || fontScale >= 1}
      style={styles.savedTitle}
    >
      저장 컬렉션
    </Text>
  )
}

export const NativeChrome = ({
  offer,
  send,
  onChromeReady,
}: {
  offer: ChromeOffer
  send: (offer: ChromeOffer, action?: ChromeAction) => void
  onChromeReady?: (offer: ChromeOffer) => void
}) => {
  const { frame, model } = offer
  const surface = useRef<ComponentRef<typeof View>>(null)
  const [logoLoaded, setLogoLoaded] = useState(false)
  const visible = model.kind !== 'home' || !onChromeReady || logoLoaded
  useEffect(() => {
    if (frame && visible) send(offer)
  }, [frame, offer, send, visible])
  useEffect(() => {
    if (
      !frame ||
      !visible ||
      !onChromeReady ||
      (model.kind !== 'tabs' && model.kind !== 'home')
    )
      return
    let active = true
    let paint: number | undefined
    surface.current?.measure((_x, _y, width, height) => {
      if (!active || width <= 0 || height <= 0) return
      paint = requestAnimationFrame(() => onChromeReady(offer))
    })
    return () => {
      active = false
      if (paint !== undefined) cancelAnimationFrame(paint)
    }
  }, [frame, model.kind, offer, onChromeReady, visible])
  if (!frame) return null

  const bounds = {
    left: frame.x,
    top: frame.y,
    width: frame.width,
    height: frame.height,
  }
  if (model.kind === 'tabs') {
    return (
      <View
        ref={surface}
        collapsable={onChromeReady ? false : undefined}
        accessibilityRole="tablist"
        style={[styles.frame, bounds, styles.tabBar]}
      >
        {TAB_IDS.map((id) => {
          const label = TAB_LABELS[id]
          const selected = id === model.selected
          const Icon = id === 'myReservations' ? undefined : tabIcons[id]
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => send(offer, id)}
              style={styles.tab}
            >
              {Icon ? (
                <Icon color={selected ? '#273033' : '#b3b3b3'} />
              ) : (
                <MyReservationIcon selected={selected} />
              )}
              <Text numberOfLines={1} style={styles.tabLabel}>
                {label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    )
  }

  if (model.kind === 'home') {
    return (
      <View
        ref={surface}
        collapsable={onChromeReady ? false : undefined}
        accessibilityElementsHidden={!visible}
        pointerEvents={visible ? 'box-none' : 'none'}
        style={[styles.frame, bounds, styles.home, !visible && styles.hidden]}
      >
        <Image
          accessibilityLabel="Hashi"
          source={logo}
          style={styles.logo}
          onLoad={onChromeReady ? () => setLogoLoaded(true) : undefined}
        />
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="식당 또는 메뉴 검색하기"
          onPress={() => send(offer, 'search')}
          style={({ pressed }) => [
            styles.search,
            pressed && styles.searchPressed,
          ]}
        >
          <SearchIcon color="#4a5b63" />
          <Text numberOfLines={1} style={styles.searchLabel}>
            식당 혹은 메뉴를 검색해보세요
          </Text>
        </Pressable>
      </View>
    )
  }

  return model.kind === 'saved' ? (
    <View pointerEvents="none" style={[styles.frame, bounds, styles.saved]}>
      <SavedHeaderTitle />
    </View>
  ) : (
    <View
      pointerEvents="none"
      style={[styles.frame, bounds, styles.reservations]}
    >
      <Text accessibilityRole="header" style={styles.reservationTitle}>
        {model.title}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', backgroundColor: '#fff' },
  hidden: { opacity: 0 },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 26.5,
    paddingTop: 5,
  },
  tab: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: 10,
    color: '#273033',
    textAlign: 'center',
    includeFontPadding: false,
  },
  home: {
    backgroundColor: 'transparent',
    paddingTop: 18,
    paddingHorizontal: 20,
  },
  logo: { width: 73, height: 23 },
  search: {
    height: 45,
    marginTop: 15,
    paddingHorizontal: 12,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#f6f6f6',
  },
  searchPressed: { backgroundColor: '#dcdde0' },
  searchLabel: {
    flex: 1,
    fontSize: 16,
    color: '#b3b3b3',
    includeFontPadding: false,
  },
  saved: {
    alignItems: 'center',
    paddingTop: 34.5,
    boxShadow: '0px 4px 4px rgba(179, 179, 179, 0.1)',
  },
  savedTitle: {
    color: '#4a4a4a',
    fontSize: 18,
    fontWeight: '600',
    includeFontPadding: false,
  },
  reservations: { justifyContent: 'flex-start' },
  reservationTitle: {
    color: '#273033',
    fontSize: 24,
    fontWeight: '600',
    includeFontPadding: false,
  },
})
