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

const otherBlockedPaths = [
  ROUTES.profileEdit,
  ROUTES.withdrawal,
  ROUTES.reservationComplete,
  ROUTES.reservationPaymentInfo,
]

export const canPreviewBackRoute = (pathname: string) =>
  !isProtectedBackRoute(pathname) &&
  !otherBlockedPaths.some((path) => matchPath(path, pathname))
