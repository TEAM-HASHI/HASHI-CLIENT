import { WarningTriangleLightIcon } from '@hashi/hds-icons'
import { showToast } from '@hashi/hds-ui'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { parseNativePushEvent } from '@hashi/mobile-webview-protocol/push'
import {
  acknowledgeNativePush,
  isCurrentNativePushDelivery,
} from '@/shared/notifications/nativePush'
import { getNavigationDocumentId } from '@/shared/navigation/nativeNavigation'
import { NotificationPushSelection } from '@/pages/notifications/components/NotificationPushSelection'
import {
  useLocation,
  useNavigate,
  useNavigationType,
  useSearchParams,
} from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import {
  getReservationAlternativesPath,
  getReservationDetailPath,
  getReservationFailurePath,
  getReservationPaymentInfoPath,
  getRestaurantReviewNewPath,
} from '@/app/router/routePaths'
import {
  NotificationHeader,
  NotificationLayout,
  NotificationLoadError,
  type NotificationTabTypes,
} from '@/features/notification/components'
import { NotificationNewsPanel } from '@/pages/notifications/components/NotificationNewsPanel'
import { useNotificationNews } from '@/pages/notifications/hooks/useNotificationNews'
import { ServiceNoticeDetail } from '@/pages/notifications/components/ServiceNoticeDetail'
import { ServiceNoticeList } from '@/pages/notifications/components/ServiceNoticeList'
import type { ServiceNoticeSummary } from '@/pages/notifications/types'
import { useServiceNotices } from '@/pages/notifications/hooks/useServiceNotices'
import { useServiceNoticePush } from '@/pages/notifications/hooks/useServiceNoticePush'
import { useNotificationSession } from '@/features/notification/queries/useNotificationSession'
import { LoadingScreen } from '@/shared/components/loadingScreen'
import { NotFoundPage } from '@/pages/notFound/NotFoundPage'
import type {
  NewsNotificationTypes,
  NotificationDestinationTypes,
} from '@/pages/notifications/types'
import {
  readNotificationHistory,
  saveNotificationHistory,
} from '@/pages/notifications/utils/notificationHistory'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import {
  getPageScrollTarget,
  getPageScrollY,
  scrollPageTo,
} from '@/shared/utils/pageScroll'

const PAGE_SIZE = 10

export const NotificationsPage = () => {
  const { version, isAuthenticated } = useNotificationSession()
  const location = useLocation()
  if (
    (location.state as { notificationTargetUnavailable?: boolean } | null)
      ?.notificationTargetUnavailable
  )
    return <NotFoundPage />
  return <NotificationsContent key={`${version}:${isAuthenticated}`} />
}

const NotificationsContent = () => {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const navigationType = useNavigationType()
  const { isAuthenticated } = useAuthStatus()
  const isMember = isAuthenticated
  const pushIntent = useMemo(() => {
    const state: unknown = location.state
    if (!state || typeof state !== 'object' || !('nativePush' in state))
      return null
    const intent = parseNativePushEvent(state.nativePush)
    return intent?.kind === 'opened' &&
      intent.documentId === getNavigationDocumentId() &&
      isCurrentNativePushDelivery(intent.deliveryId) &&
      'nativePushSessionVersion' in state &&
      state.nativePushSessionVersion === getAuthSessionVersion()
      ? intent
      : null
  }, [location.state, isAuthenticated])
  const [restoration] = useState(() =>
    navigationType === 'POP'
      ? readNotificationHistory(location.key, getAuthSessionVersion(), isMember)
      : null,
  )
  const newsScroll = useRef(restoration?.newsScroll ?? 0)
  const noticeParam = params.get('notice')
  const noticePushIntent =
    pushIntent?.target.type === 'SERVICE_NOTICE' &&
    String(pushIntent.target.targetId) === noticeParam
      ? pushIntent
      : null
  const activeTab =
    noticeParam !== null || params.get('tab') === 'notice' ? 'notice' : 'news'
  const news = useNotificationNews(activeTab === 'news', restoration?.news)
  const service = useServiceNotices(
    activeTab === 'notice',
    noticeParam,
    (restoration?.noticeVisibleCount ?? PAGE_SIZE) / PAGE_SIZE,
  )
  const { selectedNotice, isUnavailable, removeUnavailable } = service
  const listScroll = useRef(restoration?.noticeScroll ?? 0)
  const previousView = useRef<string | null>(null)
  const unavailableEntry = useRef<string | null>(null)

  const saveHistory = () => {
    if (
      activeTab === 'news' &&
      !news.isRestoring &&
      news.state.status === 'success' &&
      previousView.current === 'news'
    )
      newsScroll.current = getPageScrollY()
    else if (
      activeTab === 'notice' &&
      noticeParam === null &&
      !service.isLoading &&
      !service.isRestoring &&
      previousView.current === 'notice'
    )
      listScroll.current = getPageScrollY()
    saveNotificationHistory({
      entryKey: location.key,
      sessionVersion: getAuthSessionVersion(),
      isMember,
      news: news.snapshot,
      newsScroll: newsScroll.current,
      noticeScroll: listScroll.current,
      noticeVisibleCount: service.pageCount * PAGE_SIZE,
    })
  }

  const openNewsDestination = (destination: NotificationDestinationTypes) => {
    const state = {
      fromNotifications: true,
      notificationDestination: destination,
    }
    switch (destination.kind) {
      case 'newsList':
        return
      case 'unavailable':
        navigate(
          { pathname: location.pathname, search: location.search },
          { state: { ...state, notificationTargetUnavailable: true } },
        )
        break
      case 'reservationDetail':
        navigate(getReservationDetailPath(destination.reservationId), { state })
        break
      case 'reservationFailure':
        navigate(getReservationFailurePath(destination.reservationId), {
          state,
        })
        break
      case 'reviewWrite':
        navigate(
          getRestaurantReviewNewPath(
            destination.restaurantId,
            destination.reservationId,
          ),
          { state },
        )
        break
      case 'mypage':
        navigate(ROUTES.mypage, { state })
        break
      case 'canceledReservations':
        navigate(
          { pathname: ROUTES.myReservations, search: '?status=CANCELED' },
          { state },
        )
        break
      case 'paymentInfo':
        navigate(getReservationPaymentInfoPath(destination.reservationId), {
          state,
        })
        break
      case 'reservationAlternatives':
        navigate(getReservationAlternativesPath(destination.reservationId), {
          state,
        })
        break
    }
  }

  const handleNewsSelect = async (notification: NewsNotificationTypes) => {
    saveHistory()
    const destination = await news.onSelect(notification)
    if (destination) openNewsDestination(destination)
  }
  const clearPushIntent = useCallback(
    (search = location.search) => {
      if (!pushIntent || !isCurrentNativePushDelivery(pushIntent.deliveryId))
        return
      const next = { ...(location.state as Record<string, unknown>) }
      delete next.nativePush
      delete next.nativePushSessionVersion
      void navigate(
        { pathname: location.pathname, search },
        { replace: true, state: next },
      )
      acknowledgeNativePush(pushIntent.deliveryId)
    },
    [location.pathname, location.search, location.state, navigate, pushIntent],
  )
  const retryNoticePush = useServiceNoticePush(
    noticePushIntent?.deliveryId ?? null,
    service.refetchDetail,
    clearPushIntent,
  )

  const showUnavailable = () =>
    showToast({
      children: '확인할 수 없는 공지예요',
      icon: <WarningTriangleLightIcon aria-hidden="true" className="size-6" />,
    })

  useEffect(() => {
    if (!isUnavailable) return
    const entry = `${location.key}:${noticeParam}`
    if (unavailableEntry.current === entry) return
    const version = getAuthSessionVersion()
    let active = true
    void removeUnavailable().then(() => {
      if (!active || getAuthSessionVersion() !== version) return
      unavailableEntry.current = entry
      showUnavailable()
      const next = new URLSearchParams(params)
      next.delete('notice')
      next.set('tab', 'notice')
      if (noticePushIntent) clearPushIntent(`?${next}`)
      else setParams(next, { replace: true })
    })
    return () => {
      active = false
    }
  }, [
    location.key,
    noticeParam,
    params,
    isUnavailable,
    removeUnavailable,
    setParams,
    noticePushIntent,
    clearPushIntent,
  ])

  useLayoutEffect(() => {
    const view = noticeParam !== null ? `detail:${noticeParam}` : activeTab
    if (previousView.current === view) return
    if (
      view === 'news' &&
      (news.isRestoring ||
        news.state.status === 'loading' ||
        news.state.status === 'error')
    ) {
      // The pending view replaced the list, so returning still needs restoration.
      previousView.current = null
      return
    }
    if (
      view === 'notice' &&
      (service.isLoading || service.isRestoring || service.isError)
    )
      return
    previousView.current = view
    scrollPageTo({
      top:
        noticeParam !== null
          ? 0
          : activeTab === 'news'
            ? newsScroll.current
            : listScroll.current,
      behavior: 'auto',
    })
  }, [
    activeTab,
    noticeParam,
    service.isLoading,
    service.isRestoring,
    service.isError,
    news.isRestoring,
    news.state.status,
  ])

  useLayoutEffect(() => {
    // 각 commit의 표시 상태와 스크롤을 보관해 브라우저 뒤로/앞으로도 복원한다.
    const persistHistory = () => saveHistory()
    persistHistory()
    const target = getPageScrollTarget()
    target.addEventListener('scroll', persistHistory, { passive: true })
    return () => target.removeEventListener('scroll', persistHistory)
  })

  const handleSelect = (notice: ServiceNoticeSummary) => {
    saveHistory()
    const next = new URLSearchParams(params)
    next.set('tab', 'notice')
    next.set('notice', String(notice.id))
    setParams(next, { state: { notificationNoticeOpened: true } })
  }

  const handleBack = () => {
    if (noticeParam) {
      if (noticePushIntent) {
        const next = new URLSearchParams(params)
        next.delete('notice')
        next.set('tab', 'notice')
        clearPushIntent(`?${next}`)
        return
      }
      if (
        (location.state as { notificationNoticeOpened?: boolean } | null)
          ?.notificationNoticeOpened
      ) {
        navigate(-1)
      } else {
        const next = new URLSearchParams(params)
        next.delete('notice')
        next.set('tab', 'notice')
        setParams(next, { replace: true })
      }
    } else if (window.history.state?.idx > 0) {
      navigate(-1)
    } else {
      navigate(ROUTES.home, { replace: true })
    }
  }

  const renderContent = () => {
    if (service.isDetail) {
      if (service.isUnavailable || service.isLoading) return <LoadingScreen />
      if (service.isError)
        return (
          <NotificationLoadError
            className="pt-50"
            onRetry={noticePushIntent ? retryNoticePush : service.retry}
          />
        )
      return selectedNotice ? (
        <ServiceNoticeDetail
          key={selectedNotice.id}
          notice={selectedNotice}
          onInternalNavigate={() => saveHistory()}
        />
      ) : (
        <LoadingScreen />
      )
    }
    if (activeTab === 'news')
      return (
        <NotificationNewsPanel
          state={news.state}
          now={news.now}
          onSelect={(notification) => {
            void handleNewsSelect(notification)
          }}
          isSelecting={news.isSelecting}
          onLogin={news.onLogin}
          onRetry={news.onRetry}
          onLoadMore={news.onLoadMore}
        />
      )
    if (service.isError)
      return <NotificationLoadError className="pt-50" onRetry={service.retry} />
    if (service.isLoading) return <LoadingScreen />
    if (service.notices.length === 0)
      return (
        <p className="typo-body-7 px-5 pt-10 text-center">
          등록된 공지사항이 없어요.
        </p>
      )
    return (
      <ServiceNoticeList
        notices={service.notices}
        hasNext={service.hasNext}
        isNextError={service.isNextError}
        isFetching={service.isFetching}
        onLoadMore={() => void service.loadMore()}
        onRetry={service.retry}
        onSelect={handleSelect}
      />
    )
  }

  const handleTabChange = (tab: NotificationTabTypes) => {
    if (!pushIntent) saveHistory()
    const next = new URLSearchParams(params)
    next.set('tab', tab)
    if (pushIntent) clearPushIntent(`?${next}`)
    else setParams(next, { replace: true })
  }

  if (
    pushIntent &&
    pushIntent.target.type !== 'SERVICE_NOTICE' &&
    isAuthenticated
  ) {
    return (
      <NotificationLayout
        activeTab="news"
        onBack={() => clearPushIntent()}
        onTabChange={handleTabChange}
      >
        <NotificationPushSelection
          key={pushIntent.deliveryId}
          intent={{ ...pushIntent, target: pushIntent.target }}
          onSelect={(notification) => news.onSelect(notification, 'push')}
          onResolved={(destination) => {
            if (!isCurrentNativePushDelivery(pushIntent.deliveryId)) return
            clearPushIntent()
            openNewsDestination(destination)
          }}
          onDismiss={() => clearPushIntent()}
        />
      </NotificationLayout>
    )
  }

  if (service.isDetail) {
    return (
      <div className="app-mobile-fixed-header-content min-h-dvh bg-white">
        <PageFixedArea>
          <div
            className="app-mobile-fixed-top z-fixed bg-white"
            data-page-scroll-top
          >
            <NotificationHeader
              elevated
              onBack={handleBack}
              title="서비스 공지"
            />
          </div>
        </PageFixedArea>
        {renderContent()}
      </div>
    )
  }

  return (
    <NotificationLayout
      activeTab={activeTab}
      onBack={handleBack}
      onTabChange={handleTabChange}
    >
      {renderContent()}
    </NotificationLayout>
  )
}
