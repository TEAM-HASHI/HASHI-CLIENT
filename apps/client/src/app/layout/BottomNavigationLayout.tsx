import { Outlet, useLocation, useNavigate } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { isCollectionMapState } from '@/features/collection/utils/collectionMapState'
import { AppBottomNavigation } from '@/shared/components/appBottomNavigation'

export const BottomNavigationLayout = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const collectionMap =
    location.pathname === ROUTES.map && isCollectionMapState(location.state)
      ? location.state
      : null
  const selectedPathname =
    collectionMap && collectionMap.origin !== 'map'
      ? collectionMap.origin === 'mypage'
        ? ROUTES.mypageSaved
        : ROUTES.saved
      : location.pathname

  return (
    <>
      <div className="app-mobile-bottom-nav-layout">
        <Outlet />
      </div>
      <AppBottomNavigation
        selectedPathname={selectedPathname}
        onCurrentItemPress={
          location.pathname === ROUTES.map
            ? () =>
                navigate(ROUTES.map, {
                  replace: true,
                  state: { resetMap: true },
                })
            : undefined
        }
      />
    </>
  )
}
