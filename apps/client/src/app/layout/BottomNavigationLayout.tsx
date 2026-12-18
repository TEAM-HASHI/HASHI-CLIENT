import {
  HomeIcon,
  MapIcon,
  MyIcon,
  MyReservationIcon,
  SaveIcon,
} from '@hashi/hds-icons'
import { BottomNavigation, type BottomNavigationItem } from '@hashi/hds-ui'
import {
  isTabId,
  TAB_IDS,
  TAB_LABELS,
  type TabId,
} from '@hashi/mobile-webview-protocol/chrome'
import { type ReactNode, useMemo } from 'react'
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { isCollectionMapState } from '@/features/collection/utils/collectionMapState'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { useNativeChromeSlot } from '@/shared/navigation/useNativeChromeSlot'

const tabIcons = {
  home: <HomeIcon />,
  save: <SaveIcon />,
  map: <MapIcon />,
  myReservations: <MyReservationIcon />,
  mypage: <MyIcon />,
}
const bottomNavigationItems = TAB_IDS.map(
  (value): BottomNavigationItem => ({
    value,
    label: TAB_LABELS[value],
    icon: tabIcons[value],
  }),
)

const bottomNavigationPath = {
  home: ROUTES.home,
  save: ROUTES.saved,
  map: ROUTES.map,
  myReservations: ROUTES.myReservations,
  mypage: ROUTES.mypage,
} as const

type LoginRequiredLocationState = {
  from?: {
    pathname?: string
  }
}

const getBottomNavigationValue = (
  pathname: string,
  fallbackPathname?: string,
): TabId | undefined => {
  const targetPathname =
    pathname === ROUTES.loginRequired && fallbackPathname
      ? fallbackPathname
      : pathname

  if (
    targetPathname === ROUTES.myReservations ||
    matchPath(ROUTES.reservationAlternatives, targetPathname)
  ) {
    return 'myReservations'
  }

  if (
    targetPathname === ROUTES.saved ||
    matchPath(ROUTES.collectionDetail, targetPathname)
  ) {
    return 'save'
  }

  if (targetPathname === ROUTES.map) {
    return 'map'
  }

  if (
    targetPathname === ROUTES.mypage ||
    matchPath({ path: ROUTES.terms, end: false }, targetPathname)
  ) {
    return 'mypage'
  }

  if (targetPathname === ROUTES.home) {
    return 'home'
  }

  return undefined
}

export const BottomNavigationLayout = ({
  children,
}: {
  children?: ReactNode
}) => {
  const location = useLocation()
  const navigate = useNavigate()
  const loginRequiredState = location.state as LoginRequiredLocationState | null
  const collectionMap =
    location.pathname === ROUTES.map && isCollectionMapState(location.state)
      ? location.state
      : null
  const navigationPath =
    collectionMap && collectionMap.origin !== 'map'
      ? ROUTES.saved
      : location.pathname
  const selected = getBottomNavigationValue(
    navigationPath,
    loginRequiredState?.from?.pathname,
  )
  const selectTab = (value: string) => {
    if (!isTabId(value)) return
    if (
      value !== selected ||
      (value === 'myReservations' &&
        location.pathname !== ROUTES.myReservations)
    )
      navigate(bottomNavigationPath[value])
    else if (location.pathname === ROUTES.map)
      navigate(ROUTES.map, { replace: true, state: { resetMap: true } })
  }
  const tabs = useMemo(
    () => ({ kind: 'tabs' as const, selected: selected ?? null }),
    [selected],
  )
  const { ref: tabsRef, replaced } = useNativeChromeSlot<HTMLElement>(
    tabs,
    selectTab,
  )

  return (
    <>
      <div className="app-mobile-bottom-nav-layout">
        {children ?? <Outlet />}
      </div>
      <PageFixedArea>
        <BottomNavigation
          ref={tabsRef}
          data-back-preview-bar=""
          style={replaced ? { visibility: 'hidden' } : undefined}
          onClick={(event) => {
            if (
              selected &&
              event.target instanceof Element &&
              event.target.closest('button[aria-current="page"]')
            ) {
              selectTab(selected)
            }
          }}
          className="app-mobile-fixed-bottom h-[var(--app-mobile-bottom-nav-height)] pb-[var(--app-mobile-bottom-nav-inset)]"
          items={bottomNavigationItems}
          onValueChange={selectTab}
          value={selected}
        />
      </PageFixedArea>
    </>
  )
}
