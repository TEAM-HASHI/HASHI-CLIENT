import { isNetworkError, isTimeoutError } from 'ky'
import { useQueryClient } from '@tanstack/react-query'
import { reviewContextQueryKeys } from '@/features/review/queries/reviewContextQueryKeys'
import { reservationDetailQueryKey } from '@/features/reservation/queries/useReservationDetailQuery'
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { showToast } from '@hashi/hds-ui'
import { ROUTES } from '@/app/router/path'
import { useKakaoOAuthStart } from '@/features/auth/hooks/useKakaoOAuthStart'
import { useNotificationsQuery } from '@/features/notification/queries/useNotificationsQuery'
import { useNotificationSession } from '@/features/notification/queries/useNotificationSession'
import { useReadNotification } from '@/features/notification/mutations/useReadNotification'
import type {
  NewsNotificationSelectionTypes,
  NotificationNewsStateTypes,
} from '@/pages/notifications/types'
import type { NotificationNewsSnapshot } from '@/pages/notifications/utils/notificationHistory'
import { toNewsNotification } from '@/pages/notifications/utils/newsNotificationModel'
import {
  resolveNewsDestination,
  type ResolvedNewsDestination,
} from '@/pages/notifications/utils/resolveNewsDestination'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import { checkHasHttpStatus, checkIsNotFoundError } from '@/shared/api/apiError'
import { getErrorPresentation } from '@/shared/api/errorPresentation'

export const useNotificationNews = (
  enabled: boolean,
  restoration?: NotificationNewsSnapshot,
) => {
  const { version, isAuthenticated } = useNotificationSession()
  const location = useLocation()
  const query = useNotificationsQuery(enabled)
  const read = useReadNotification()
  const client = useQueryClient()
  const { startKakaoOAuth } = useKakaoOAuthStart()
  const [now, setNow] = useState(Date.now)
  const [visiblePages, setVisiblePages] = useState(
    (restoration?.visibleCount ?? 10) / 10,
  )
  const [selection, setSelection] = useState<{
    entry: string
    token: symbol
  } | null>(null)
  const selecting = useRef<{ token: symbol; entry: string } | null>(null)
  const activeEntry = useRef<string | null>(null)
  const requesting = useRef(false)
  const pages = query.data?.pages ?? []
  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError } = query
  const canFetch = !!hasNextPage && !isFetching
  const entry = location.key

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!enabled || selecting.current?.entry !== entry) selecting.current = null
    activeEntry.current = enabled ? entry : null
    return () => {
      activeEntry.current = null
    }
  }, [entry, enabled])
  useEffect(() => {
    if (
      !enabled ||
      !isAuthenticated ||
      !canFetch ||
      isFetchNextPageError ||
      requesting.current ||
      pages.length >= visiblePages
    )
      return
    requesting.current = true
    void fetchNextPage({ cancelRefetch: false }).finally(() => {
      requesting.current = false
    })
  }, [
    enabled,
    isAuthenticated,
    canFetch,
    isFetchNextPageError,
    pages.length,
    visiblePages,
    fetchNextPage,
  ])

  const onLoadMore = async () => {
    if (!enabled || !isAuthenticated || isFetching || requesting.current) return
    if (visiblePages < pages.length) {
      setVisiblePages((n) => n + 1)
      return
    }
    if (!hasNextPage) return
    const extending = visiblePages <= pages.length
    requesting.current = true
    try {
      const result = await fetchNextPage({ cancelRefetch: false })
      if (!result.isFetchNextPageError && extending)
        setVisiblePages((n) => n + 1)
    } finally {
      requesting.current = false
    }
  }
  const seen = new Set<number>()
  const notifications = pages
    .slice(0, visiblePages)
    .flatMap((p) => p.notifications)
    .filter((n) => {
      if (seen.has(n.notificationId)) return false
      seen.add(n.notificationId)
      return true
    })
    .map(toNewsNotification)
  const isError = query.isError && notifications.length === 0
  const state: NotificationNewsStateTypes = !isAuthenticated
    ? { status: 'guest' }
    : query.isPending
      ? { status: 'loading' }
      : isError
        ? { status: 'error' }
        : {
            status: 'success',
            notifications,
            hasNextPage: visiblePages < pages.length || !!hasNextPage,
            isFetchingNextPage: query.isFetchingNextPage,
            isFetching,
            isFetchNextPageError:
              query.isFetchNextPageError || query.isRefetchError,
          }
  const onSelect = async (
    notification: NewsNotificationSelectionTypes,
    source: 'list' | 'push' = 'list',
  ) => {
    if (!isAuthenticated || !enabled || selecting.current?.entry === entry)
      return
    const token = Symbol()
    selecting.current = { token, entry }
    setSelection({ entry, token })
    const isCurrent = () =>
      activeEntry.current === entry &&
      selecting.current?.token === token &&
      getAuthSessionVersion() === version
    try {
      if (!notification.isRead) {
        try {
          await read.mutateAsync({ id: Number(notification.id), version })
        } catch (error) {
          const isTemporaryError =
            (checkHasHttpStatus(error) && error.status >= 500) ||
            isNetworkError(error) ||
            isTimeoutError(error)
          if (!isTemporaryError || source === 'push') throw error
          if (!isCurrent()) return
          showToast({ children: getErrorPresentation(error).message })
        }
      }
      if (!isCurrent()) return
      const resolved = await resolveNewsDestination(notification).catch(
        (error): ResolvedNewsDestination => {
          if (
            checkHasHttpStatus(error) &&
            (error.status === 403 || error.status === 404)
          )
            return { destination: { kind: 'unavailable' } }
          throw error
        },
      )
      if (isCurrent()) {
        const cancellations: Promise<void>[] = []
        if (resolved.reservation)
          cancellations.push(
            client.cancelQueries({
              queryKey: reservationDetailQueryKey(resolved.reservation.id),
              exact: true,
            }),
          )
        if (resolved.reviewContext)
          cancellations.push(
            client.cancelQueries({
              queryKey: reviewContextQueryKeys.context(
                resolved.reviewContext.id,
              ),
              exact: true,
            }),
          )
        await Promise.all(cancellations)
        if (!isCurrent()) return
        if (resolved.reservation)
          client.setQueryData(
            reservationDetailQueryKey(resolved.reservation.id),
            resolved.reservation.data,
          )
        if (resolved.reviewContext)
          client.setQueryData(
            reviewContextQueryKeys.context(resolved.reviewContext.id),
            resolved.reviewContext.data,
          )
        return resolved.destination
      }
    } catch (error) {
      if (isCurrent()) {
        showToast({
          children: checkIsNotFoundError(error)
            ? '확인할 수 없는 알림이에요'
            : getErrorPresentation(error).message,
        })
        if (checkIsNotFoundError(error)) return { kind: 'newsList' } as const
      }
    } finally {
      if (selecting.current?.token === token) selecting.current = null
      setSelection((current) => (current?.token === token ? null : current))
    }
  }
  const count =
    query.isPending || hasNextPage || isFetchNextPageError
      ? visiblePages
      : Math.min(visiblePages, pages.length || 1)
  return {
    state,
    now,
    snapshot: { visibleCount: count * 10 },
    isRestoring:
      isAuthenticated &&
      (isFetching || (pages.length < visiblePages && !!hasNextPage)),
    isSelecting: enabled && selection?.entry === entry,
    onSelect,
    onLogin: () => startKakaoOAuth(ROUTES.notifications),
    onRetry: () => {
      if (isFetchNextPageError) void onLoadMore()
      else void query.refetch()
    },
    onLoadMore,
  }
}
