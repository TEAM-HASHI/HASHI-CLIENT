import { generatePath } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'

export const getRestaurantDetailPath = (restaurantId: string) =>
  generatePath(ROUTES.restaurantDetail, { restaurantId })

export const getMagazineDetailPath = (magazineId: string) =>
  generatePath(ROUTES.magazineDetail, { magazineId })

export const getRestaurantMenuDetailPath = (
  restaurantId: string,
  menuId: string,
) => generatePath(ROUTES.restaurantMenuDetail, { menuId, restaurantId })

export const getRestaurantReservationNewPath = (restaurantId: string) =>
  generatePath(ROUTES.restaurantReservationNew, { restaurantId })

export const getReservationDetailPath = (reservationId: string) =>
  generatePath(ROUTES.reservationDetail, { reservationId })

export const getCanceledReservationsPath = () =>
  `${ROUTES.myReservations}?status=CANCELED`

export const getReservationFailurePath = (reservationId: string) =>
  generatePath(ROUTES.reservationFailure, { reservationId })

export const getReservationPaymentInfoPath = (reservationId: string) =>
  generatePath(ROUTES.reservationPaymentInfo, { reservationId })

export const getReservationAlternativesPath = (reservationId: string) =>
  generatePath(ROUTES.reservationAlternatives, { reservationId })

export const getReservationCompletePath = (reservationId: string) =>
  generatePath(ROUTES.reservationComplete, { reservationId })

export const getRestaurantReviewNewPath = (
  restaurantId: string,
  reservationId: string,
) => {
  const pathname = generatePath(ROUTES.reviewNew, { restaurantId })
  const searchParams = new URLSearchParams({ reservationId })

  return `${pathname}?${searchParams.toString()}`
}

export const getReviewReportPath = (reviewId: string) =>
  generatePath(ROUTES.reviewReport, { reviewId })

export const getNoticeDetailPath = (noticeId: string) =>
  generatePath(ROUTES.noticeDetail, { noticeId })
export const getTermsDetailPath = (policyId: string) =>
  generatePath(ROUTES.termsDetail, { policyId })

export const getCollectionDetailPath = (collectionId: string) =>
  generatePath(ROUTES.collectionDetail, { collectionId })

export const getCollectionEditPath = (collectionId: string) =>
  generatePath(ROUTES.collectionEdit, { collectionId })

export const getCollectionRestaurantEditPath = (collectionId: string) =>
  generatePath(ROUTES.collectionRestaurantEdit, { collectionId })
