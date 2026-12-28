import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'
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
import { AppText } from '../shared/AppText'

const tabIcons = {
  home: HomeIcon,
  save: SaveIcon,
  map: MapIcon,
  mypage: MyIcon,
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const logo = require('../../assets/navigation/hashi-logo.png')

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
              <AppText
                numberOfLines={1}
                variant="caption5"
                style={styles.tabLabel}
              >
                {label}
              </AppText>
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
          <AppText numberOfLines={1} variant="body4" style={styles.searchLabel}>
            식당 혹은 메뉴를 검색해보세요
          </AppText>
        </Pressable>
      </View>
    )
  }

  return model.kind === 'saved' ? (
    <View pointerEvents="none" style={[styles.frame, bounds, styles.saved]}>
      <AppText
        accessibilityRole="header"
        numberOfLines={1}
        variant="subHeader1"
        style={[
          styles.savedTitle,
          { marginTop: Math.max(0, frame.height - 40.5) },
        ]}
      >
        저장 컬렉션
      </AppText>
    </View>
  ) : (
    <View
      pointerEvents="none"
      style={[styles.frame, bounds, styles.reservations]}
    >
      <AppText
        accessibilityRole="header"
        variant="header1"
        style={styles.reservationTitle}
      >
        {model.title}
      </AppText>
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
    color: '#273033',
    textAlign: 'center',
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
    color: '#b3b3b3',
  },
  saved: {
    alignItems: 'center',
    boxShadow: '0px 4px 4px rgba(179, 179, 179, 0.1)',
  },
  savedTitle: {
    alignSelf: 'stretch',
    textAlign: 'center',
    color: '#4a4a4a',
  },
  reservations: { justifyContent: 'flex-start' },
  reservationTitle: {
    color: '#273033',
  },
})
