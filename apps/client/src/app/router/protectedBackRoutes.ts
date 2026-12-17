import { matchPath } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'

const guardedPaths = [
  ROUTES.restaurantReservationNew,
  ROUTES.anywhereReservation,
  ROUTES.reservationRequest,
  ROUTES.collectionNew,
  ROUTES.collectionEdit,
  ROUTES.collectionRestaurantEdit,
]

export const isProtectedBackRoute = (pathname: string) =>
  guardedPaths.some((path) => matchPath(path, pathname))

const otherBlockedPaths = [ROUTES.withdrawal, ROUTES.reservationComplete]

export const canPreviewBackRoute = (pathname: string, state?: unknown) =>
  !isProtectedBackRoute(pathname) &&
  !otherBlockedPaths.some((path) => matchPath(path, pathname)) &&
  (!matchPath(ROUTES.reservationPaymentInfo, pathname) ||
    (state as { fromNotifications?: boolean } | null)?.fromNotifications ===
      true)
