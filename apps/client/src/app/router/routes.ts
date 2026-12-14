import { createElement, type ReactNode } from 'react'
import type { RouteObject } from 'react-router-dom'

import { BottomNavigationLayout } from '@/app/layout/BottomNavigationLayout'
import { RootLayout } from '@/app/layout/RootLayout'
import { lazyPages } from '@/app/router/lazy'
import { ROUTES } from '@/app/router/path'
import {
  RouteLoadingBoundary,
  SilentRouteLoadingBoundary,
} from '@/app/router/RouteLoadingBoundary'
import { AuthOnlyRoute, GuestOnlyRoute } from '@/app/router/RouteGuards'
import { HomePage } from '@/pages/home'

const withLazyFallback = (element: ReactNode) => {
  return createElement(RouteLoadingBoundary, null, element)
}

const withSilentLazyFallback = (element: ReactNode) => {
  return createElement(SilentRouteLoadingBoundary, null, element)
}

export const appRoutes: RouteObject[] = [
  {
    path: ROUTES.home,
    element: createElement(RootLayout),
    children: [
      {
        element: withLazyFallback(createElement(BottomNavigationLayout)),
        children: [
          {
            index: true,
            element: createElement(HomePage),
          },
          {
            path: ROUTES.notifications,
            element: lazyPages.notifications(),
          },
          {
            path: ROUTES.map,
            element: lazyPages.map(),
          },
          {
            path: ROUTES.notices,
            element: lazyPages.notices(),
          },
          {
            path: ROUTES.noticeDetail,
            element: lazyPages.noticeDetail(),
          },
          {
            path: ROUTES.collectionDetail,
            element: lazyPages.saved(),
          },
          {
            path: ROUTES.terms,
            element: lazyPages.terms(),
          },
          {
            path: ROUTES.termsDetail,
            element: lazyPages.termsDetail(),
          },
        ],
      },
      {
        path: ROUTES.notificationSettings,
        element: withLazyFallback(lazyPages.notificationSettings()),
      },
      {
        path: ROUTES.comingSoon,
        element: withLazyFallback(lazyPages.comingSoon()),
      },
      {
        path: ROUTES.search,
        element: withLazyFallback(lazyPages.search()),
      },
      {
        path: ROUTES.todayRestaurant,
        element: withLazyFallback(lazyPages.todayRestaurant()),
      },
      {
        path: ROUTES.restaurantDetail,
        element: withLazyFallback(lazyPages.restaurantDetail()),
      },
      {
        path: ROUTES.restaurantMenuDetail,
        element: lazyPages.restaurantMenuDetail(),
      },
      {
        path: ROUTES.hashiPickRestaurants,
        element: withSilentLazyFallback(lazyPages.hashiPick()),
      },
      {
        path: ROUTES.popularRestaurants,
        element: withSilentLazyFallback(lazyPages.popularRestaurants()),
      },
      {
        path: ROUTES.hotSnsRestaurants,
        element: withSilentLazyFallback(lazyPages.hotSnsRestaurants()),
      },
      {
        path: ROUTES.magazines,
        element: withLazyFallback(lazyPages.magazines()),
      },
      {
        path: ROUTES.magazineDetail,
        element: withLazyFallback(lazyPages.magazineDetail()),
      },
      {
        path: ROUTES.kakaoOAuthCallback,
        element: withLazyFallback(lazyPages.kakaoOAuthCallback()),
      },
      {
        element: withLazyFallback(createElement(AuthOnlyRoute)),
        children: [
          {
            path: ROUTES.reviewNew,
            element: lazyPages.reviewNew(),
          },
          {
            path: ROUTES.recentRestaurants,
            element: lazyPages.recentRestaurants(),
          },
          {
            path: ROUTES.myReviews,
            element: lazyPages.myReviews(),
          },
          {
            path: ROUTES.reviewDetail,
            element: lazyPages.reviewDetail(),
          },
          {
            path: ROUTES.reviewEdit,
            element: lazyPages.reviewEdit(),
          },
          {
            path: ROUTES.reviewReport,
            element: lazyPages.reviewReport(),
          },
          { path: ROUTES.collectionNew, element: lazyPages.collectionForm() },
          {
            path: ROUTES.collectionRestaurantEdit,
            element: lazyPages.collectionEditor(),
          },
          { path: ROUTES.collectionEdit, element: lazyPages.collectionForm() },
          {
            path: ROUTES.saved,
            element: createElement(BottomNavigationLayout),
            children: [
              {
                index: true,
                element: lazyPages.saved(),
              },
            ],
          },
          {
            path: ROUTES.mypage,
            element: createElement(BottomNavigationLayout),
            children: [
              {
                index: true,
                element: lazyPages.mypage(),
              },
              { path: ROUTES.mypageSaved, element: lazyPages.saved() },
              {
                path: ROUTES.mypageCollectionDetail,
                element: lazyPages.saved(),
              },
            ],
          },
          {
            path: ROUTES.myReservations,
            element: createElement(BottomNavigationLayout),
            children: [
              {
                index: true,
                element: lazyPages.myReservations(),
              },
            ],
          },
          {
            path: ROUTES.profileNew,
            element: lazyPages.profileNew(),
          },
          {
            path: ROUTES.profileEdit,
            element: lazyPages.profileEdit(),
          },
          {
            path: ROUTES.withdrawal,
            element: lazyPages.withdrawal(),
          },
          {
            path: ROUTES.friendInvite,
            element: lazyPages.friendInvite(),
          },
          {
            path: ROUTES.restaurantReservationNew,
            element: lazyPages.restaurantReservationNew(),
          },
          {
            path: ROUTES.anywhereReservation,
            element: lazyPages.anywhereReservation(),
          },
          {
            path: ROUTES.reservationRequest,
            element: lazyPages.reservationRequest(),
          },
          {
            path: ROUTES.reservationDetail,
            element: withSilentLazyFallback(lazyPages.reservationDetail()),
          },
          {
            path: ROUTES.reservationFailure,
            element: withSilentLazyFallback(lazyPages.reservationDetail()),
          },
          {
            path: ROUTES.reservationPaymentInfo,
            element: lazyPages.reservationPaymentInfo(),
          },
          {
            path: ROUTES.reservationComplete,
            element: lazyPages.reservationComplete(),
          },
        ],
      },
      {
        element: withLazyFallback(createElement(GuestOnlyRoute)),
        children: [
          {
            path: ROUTES.loginRequired,
            element: createElement(BottomNavigationLayout),
            children: [
              {
                index: true,
                element: lazyPages.loginRequired(),
              },
            ],
          },
        ],
      },
      {
        element: withLazyFallback(createElement(BottomNavigationLayout)),
        children: [
          {
            path: '*',
            element: lazyPages.notFound(),
          },
        ],
      },
    ],
  },
]
