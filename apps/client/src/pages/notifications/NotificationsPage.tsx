import { WarningTriangleLightIcon } from '@hashi/hds-icons'
import { showToast } from '@hashi/hds-ui'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  useLocation,
  useNavigate,
  useNavigationType,
  useSearchParams,
} from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import {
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
import { useNoticeSession } from '@/features/notice/hooks/useNoticeSession'
import { LoadingScreen } from '@/shared/components/loadingScreen'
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
  const { version, isAuthenticated } = useNoticeSession()
  return <NotificationsContent key={`${version}:${isAuthenticated}`} />
}

const NotificationsContent = () => {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const navigationType = useNavigationType()
  const { isAuthenticated } = useAuthStatus()
  const isMember =
    isAuthenticated ||
    (import.meta.env.DEV && params.get('previewUser') === 'member')
  const [restoration] = useState(() =>
    navigationType === 'POP'
      ? readNotificationHistory(location.key, getAuthSessionVersion(), isMember)
      : null,
  )
  const news = useNotificationNews(isMember, restoration?.news)
  const newsScroll = useRef(restoration?.newsScroll ?? 0)
  const noticeParam = params.get('notice')
  const activeTab =
    noticeParam !== null || params.get('tab') === 'notice' ? 'notice' : 'news'
  const service = useServiceNotices(
    activeTab === 'notice',
    noticeParam,
    (restoration?.noticeVisibleCount ?? PAGE_SIZE) / PAGE_SIZE,
  )
  const { selectedNotice, isUnavailable, removeUnavailable } = service
  const listScroll = useRef(restoration?.noticeScroll ?? 0)
  const previousView = useRef<string | null>(null)
  const unavailableEntry = useRef<string | null>(null)

  const saveHistory = (selectedNews?: NewsNotificationTypes) => {
    if (activeTab === 'news') newsScroll.current = getPageScrollY()
    else if (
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
      news: {
        ...news.snapshot,
        readIds: selectedNews
          ? [...new Set([...news.snapshot.readIds, selectedNews.id])]
          : news.snapshot.readIds,
      },
      newsScroll: newsScroll.current,
      noticeScroll: listScroll.current,
      noticeVisibleCount: service.pageCount * PAGE_SIZE,
    })
  }

  const handleNewsSelect = (
    notification: NewsNotificationTypes,
    destination: NotificationDestinationTypes,
  ) => {
    news.onSelect(notification)
    saveHistory(notification)
    const state = {
      fromNotifications: true,
      notificationDestination: destination,
    }
    switch (destination.kind) {
      case 'reservationDetail':
        navigate(
          notification.kind === 'alternativeReservationUnavailable'
            ? getReservationFailurePath(destination.reservationId)
            : getReservationDetailPath(destination.reservationId),
          { state },
        )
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
      case 'paymentInfo':
        navigate(getReservationPaymentInfoPath(destination.reservationId), {
          state,
        })
        break
      case 'reservationAlternatives':
        navigate(ROUTES.comingSoon, { state })
        break
    }
  }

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
      setParams(next, { replace: true })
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
  ])

  useLayoutEffect(() => {
    const view = noticeParam !== null ? `detail:${noticeParam}` : activeTab
    if (previousView.current === view) return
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
          <NotificationLoadError className="pt-50" onRetry={service.retry} />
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
    if (activeTab === 'news') {
      if (news.state)
        return (
          <NotificationNewsPanel
            {...news}
            onSelect={handleNewsSelect}
            state={news.state}
          />
        )
      return (
        <p className="typo-body-7 text-warm-gray-300 px-5 pt-50 text-center">
          소식 알림은 준비 중이에요.
        </p>
      )
    }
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
    if (activeTab === 'news') newsScroll.current = getPageScrollY()
    const next = new URLSearchParams(params)
    next.set('tab', tab)
    setParams(next, { replace: true })
  }

  if (service.isDetail) {
    return (
      <div className="min-h-dvh bg-white pt-18.75">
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
