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
  getRestaurantReviewNewPath,
} from '@/app/router/routePaths'
import {
  NotificationHeader,
  NotificationLayout,
  NotificationLoadError,
  type NotificationTab,
} from '@/features/notification/components'
import { NotificationNewsPanel } from '@/pages/notifications/components/news/NotificationNewsPanel'
import { useNotificationNews } from '@/pages/notifications/hooks/useNotificationNews'
import { ServiceNoticeDetail } from '@/pages/notifications/components/notice/ServiceNoticeDetail'
import { ServiceNoticeList } from '@/pages/notifications/components/notice/ServiceNoticeList'
import { SERVICE_NOTICE_FIXTURES } from '@/pages/notifications/data/serviceNoticeFixtures'
import type { ServiceNotice } from '@/pages/notifications/types/serviceNotice'
import type {
  NewsNotification,
  NotificationDestination,
} from '@/pages/notifications/types/notificationNews'
import {
  readNotificationHistory,
  saveNotificationHistory,
} from '@/pages/notifications/utils/notificationHistory'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import warningIcon from '@/shared/assets/icons/map-toast-warning.svg'
import { AppBottomNavigation } from '@/shared/components/appBottomNavigation'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { useAuthStatus } from '@/shared/hooks/useAuthStatus'
import {
  getPageScrollTarget,
  getPageScrollY,
  scrollPageTo,
} from '@/shared/utils/pageScroll'

const PAGE_SIZE = 10

export const NotificationsPage = () => {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const navigationType = useNavigationType()
  const { isAuthenticated } = useAuthStatus()
  const preview = import.meta.env.DEV ? params.get('preview') : null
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
  const selectedNotice = SERVICE_NOTICE_FIXTURES.find(
    (notice) => String(notice.id) === noticeParam,
  )
  const activeTab =
    noticeParam || params.get('tab') === 'notice' ? 'notice' : 'news'
  const [visibleCount, setVisibleCount] = useState(
    restoration?.noticeVisibleCount ?? PAGE_SIZE,
  )
  const [readIds, setReadIds] = useState(
    () =>
      new Set([
        ...(restoration?.noticeReadIds ?? []),
        ...SERVICE_NOTICE_FIXTURES.filter((notice) => notice.isRead).map(
          (notice) => notice.id,
        ),
        ...(isMember && selectedNotice && preview !== 'detail-error'
          ? [selectedNotice.id]
          : []),
      ]),
  )
  const [removedIds, setRemovedIds] = useState<number[]>(
    restoration?.removedNoticeIds ?? [],
  )
  const listScroll = useRef(restoration?.noticeScroll ?? 0)
  const previousView = useRef<string | null>(null)
  const isDetailError = !!selectedNotice && preview === 'detail-error'

  const saveHistory = (selectedNews?: NewsNotification) => {
    if (activeTab === 'news') newsScroll.current = getPageScrollY()
    else if (!noticeParam) listScroll.current = getPageScrollY()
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
      noticeVisibleCount: visibleCount,
      noticeReadIds: [...readIds],
      removedNoticeIds: removedIds,
    })
  }

  const handleNewsSelect = (
    notification: NewsNotification,
    destination: NotificationDestination,
  ) => {
    news.onSelect(notification)
    saveHistory(notification)
    const state = {
      fromNotifications: true,
      notificationDestination: destination,
    }
    switch (destination.kind) {
      case 'reservationDetail':
        navigate(getReservationDetailPath(destination.reservationId), { state })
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
      case 'reservationAlternatives':
        navigate(ROUTES.comingSoon, { state })
        break
    }
  }

  const showUnavailable = () =>
    showToast({
      children: '확인할 수 없는 공지예요',
      icon: (
        <img
          alt=""
          aria-hidden="true"
          className="size-full"
          src={warningIcon}
        />
      ),
    })

  useEffect(() => {
    if (!noticeParam || selectedNotice) return
    showUnavailable()
    const next = new URLSearchParams(params)
    next.delete('notice')
    next.set('tab', 'notice')
    setParams(next, { replace: true })
  }, [noticeParam, params, selectedNotice, setParams])

  useLayoutEffect(() => {
    const view = noticeParam ? `detail:${noticeParam}` : activeTab
    if (previousView.current === view) return
    previousView.current = view
    scrollPageTo({
      top: noticeParam
        ? 0
        : activeTab === 'news'
          ? newsScroll.current
          : listScroll.current,
      behavior: 'auto',
    })
  }, [activeTab, noticeParam])

  useLayoutEffect(() => {
    // 각 commit의 표시 상태와 스크롤을 보관해 브라우저 뒤로/앞으로도 복원한다.
    const persistHistory = () => saveHistory()
    persistHistory()
    const target = getPageScrollTarget()
    target.addEventListener('scroll', persistHistory, { passive: true })
    return () => target.removeEventListener('scroll', persistHistory)
  })

  const handleRetry = () => {
    if (isDetailError && isMember && selectedNotice) {
      setReadIds((ids) => new Set([...ids, selectedNotice.id]))
    }
    if (preview === 'more-error') {
      setVisibleCount((count) =>
        Math.min(count + PAGE_SIZE, SERVICE_NOTICE_FIXTURES.length),
      )
    }
    const next = new URLSearchParams(params)
    next.delete('preview')
    setParams(next, { replace: true, state: location.state })
  }

  const handleSelect = (notice: ServiceNotice) => {
    if (preview === 'unavailable' && notice.id === 1) {
      setRemovedIds((ids) => [...ids, notice.id])
      showUnavailable()
      return
    }
    listScroll.current = getPageScrollY()
    if (isMember && preview !== 'detail-error')
      setReadIds((ids) => new Set([...ids, notice.id]))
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

  const notices = SERVICE_NOTICE_FIXTURES.filter(
    (notice) => !removedIds.includes(notice.id),
  )
  const displayedNotices = notices.slice(0, visibleCount).map((notice) => ({
    ...notice,
    isRead: isMember && readIds.has(notice.id),
  }))

  const renderContent = () => {
    if (selectedNotice) {
      return isDetailError ? (
        <NotificationLoadError className="pt-50" onRetry={handleRetry} />
      ) : (
        <ServiceNoticeDetail
          key={selectedNotice.id}
          notice={selectedNotice}
          onInternalNavigate={() => saveHistory()}
        />
      )
    }
    if (activeTab === 'news') {
      if (news.state)
        return (
          <NotificationNewsPanel
            {...news}
            onSelect={handleNewsSelect}
            state={news.state}
            renderError={(onRetry) => (
              <NotificationLoadError onRetry={onRetry} />
            )}
          />
        )
      return (
        <p className="typo-body-7 text-warm-gray-300 px-5 pt-50 text-center">
          소식 알림은 준비 중이에요.
        </p>
      )
    }
    if (preview === 'error') {
      return <NotificationLoadError className="pt-50" onRetry={handleRetry} />
    }
    return (
      <ServiceNoticeList
        hasNext={visibleCount < notices.length}
        isNextError={preview === 'more-error'}
        notices={displayedNotices}
        onLoadMore={() =>
          setVisibleCount((count) =>
            Math.min(count + PAGE_SIZE, notices.length),
          )
        }
        onRetry={handleRetry}
        onSelect={handleSelect}
      />
    )
  }

  const handleTabChange = (tab: NotificationTab) => {
    if (activeTab === 'notice') listScroll.current = getPageScrollY()
    else newsScroll.current = getPageScrollY()
    const next = new URLSearchParams(params)
    next.set('tab', tab)
    setParams(next, { replace: true })
  }

  if (selectedNotice) {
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
    <>
      <NotificationLayout
        activeTab={activeTab}
        onBack={handleBack}
        onTabChange={handleTabChange}
      >
        {renderContent()}
      </NotificationLayout>
      {activeTab === 'news' && news.state?.status === 'guest' ? (
        <AppBottomNavigation
          selectedPathname={ROUTES.home}
          onCurrentItemPress={() => navigate(ROUTES.home)}
          className="h-21 pb-2.5"
        />
      ) : null}
    </>
  )
}
