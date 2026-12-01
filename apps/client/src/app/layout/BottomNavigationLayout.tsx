import {
  HomeIcon,
  MapIcon,
  MyIcon,
  MyReservationIcon,
  SaveIcon,
} from '@hashi/hds-icons'
import { BottomNavigation, type BottomNavigationItem } from '@hashi/hds-ui'
import {
  matchPath,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { isCollectionMapState } from '@/features/collection/utils/collectionMapState'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import { cn } from '@/shared/utils'

const bottomNavigationItems = [
  { value: 'home', label: '홈', icon: <HomeIcon /> },
  { value: 'save', label: '저장', icon: <SaveIcon /> },
  { value: 'map', label: '지도', icon: <MapIcon /> },
  {
    value: 'myReservations',
    label: '내 예약',
    icon: <MyReservationIcon />,
  },
  { value: 'mypage', label: '마이', icon: <MyIcon /> },
] satisfies BottomNavigationItem[]

const bottomNavigationPath = {
  home: ROUTES.home,
  save: ROUTES.saved,
  map: ROUTES.map,
  myReservations: ROUTES.myReservations,
  mypage: ROUTES.mypage,
} as const

type BottomNavigationValue = (typeof bottomNavigationItems)[number]['value']

type LoginRequiredLocationState = {
  from?: {
    pathname?: string
  }
}

const getBottomNavigationValue = (
  pathname: string,
  fallbackPathname?: string,
): BottomNavigationValue | undefined => {
  const targetPathname =
    pathname === ROUTES.loginRequired && fallbackPathname
      ? fallbackPathname
      : pathname

  if (targetPathname === ROUTES.myReservations) {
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
    matchPath({ path: ROUTES.notices, end: false }, targetPathname) ||
    matchPath({ path: ROUTES.terms, end: false }, targetPathname)
  ) {
    return 'mypage'
  }

  if (targetPathname === ROUTES.home) {
    return 'home'
  }

  return undefined
}

export const BottomNavigationLayout = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { isAuthenticated } = useAuthStatus()
  const isNotifications = !!matchPath(ROUTES.notifications, location.pathname)
  const isNotificationMember =
    isAuthenticated ||
    (import.meta.env.DEV && params.get('previewUser') === 'member')
  const isGuestNews =
    !isNotificationMember ||
    (import.meta.env.DEV && params.get('previewNews') === 'guest')
  const showNavigation =
    !isNotifications ||
    (isGuestNews && params.get('tab') !== 'notice' && !params.get('notice'))
  const loginRequiredState = location.state as LoginRequiredLocationState | null
  const collectionMap =
    location.pathname === ROUTES.map && isCollectionMapState(location.state)
      ? location.state
      : null
  const navigationPath = isNotifications
    ? ROUTES.home
    : collectionMap && collectionMap.origin !== 'map'
      ? collectionMap.origin === 'mypage'
        ? ROUTES.mypageSaved
        : ROUTES.saved
      : location.pathname

  return (
    <>
      <div
        className={isNotifications ? undefined : 'app-mobile-bottom-nav-layout'}
      >
        <Outlet />
      </div>
      {showNavigation ? (
        <PageFixedArea>
          <BottomNavigation
            data-back-preview-bar=""
            onClick={(event) => {
              if (
                event.target instanceof Element &&
                event.target.closest('button[aria-current="page"]')
              ) {
                if (isNotifications) navigate(ROUTES.home)
                else if (location.pathname === ROUTES.map)
                  navigate(ROUTES.map, {
                    replace: true,
                    state: { resetMap: true },
                  })
              }
            }}
            className={cn(
              'app-mobile-fixed-bottom h-[var(--app-mobile-bottom-nav-height)] pb-[max(20px,var(--safe-area-bottom,0px))]',
              isNotifications && 'h-21 pb-2.5',
            )}
            items={bottomNavigationItems}
            onValueChange={(value) => {
              if (value in bottomNavigationPath) {
                navigate(
                  bottomNavigationPath[
                    value as keyof typeof bottomNavigationPath
                  ],
                )
              }
            }}
            value={getBottomNavigationValue(
              navigationPath,
              loginRequiredState?.from?.pathname,
            )}
          />
        </PageFixedArea>
      ) : null}
    </>
  )
}
