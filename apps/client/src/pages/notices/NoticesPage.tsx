import { BackIcon, NextIcon } from '@hashi/hds-icons'
import { Header, IconButton } from '@hashi/hds-ui'
import { useEffect, useState } from 'react'
import { useNavigate, useNavigationType } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { getNoticeDetailPath } from '@/app/router/routePaths'
import { useNoticeInfiniteQuery } from '@/features/notice/hooks/useNoticeInfiniteQuery'
import { formatNoticeLastUpdatedDate } from '@/features/notice/utils/formatNoticeDate'
import { LoadingScreen } from '@/shared/components/loadingScreen'
import { useInfiniteScrollTrigger } from '@/shared/hooks'
import {
  getPageMaxScrollY,
  getPageScrollY,
  scrollPageTo,
} from '@/shared/utils/pageScroll'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { goBackOr, useNativeBack } from '@/shared/navigation/nativeNavigation'

const NOTICE_LIST_SCROLL_KEY = 'hashi:notice-list-state'

const saveNoticeListState = (pageCount: number) => {
  try {
    sessionStorage.setItem(
      NOTICE_LIST_SCROLL_KEY,
      JSON.stringify({ scrollY: getPageScrollY(), pageCount }),
    )
  } catch {
    // 저장소를 쓸 수 없으면 위치 복원만 건너뛴다.
  }
}

const readNoticeListState = (): {
  scrollY: number
  pageCount: number
} | null => {
  try {
    const saved = sessionStorage.getItem(NOTICE_LIST_SCROLL_KEY)
    if (!saved) return null
    const state = JSON.parse(saved)
    return Number.isFinite(state.scrollY) &&
      state.scrollY >= 0 &&
      Number.isInteger(state.pageCount) &&
      state.pageCount >= 1
      ? state
      : null
  } catch {
    return null
  }
}

export const NoticesPage = () => {
  const navigate = useNavigate()
  const handleBack = () => goBackOr(navigate, ROUTES.mypage)
  useNativeBack(handleBack)
  const navigationType = useNavigationType()
  const [restoration, setRestoration] = useState(() =>
    navigationType === 'POP' ? readNoticeListState() : null,
  )
  const isRestoring = Boolean(restoration)
  const noticesQuery = useNoticeInfiniteQuery()
  const loadMoreRef = useInfiniteScrollTrigger<HTMLLIElement>({
    enabled:
      !isRestoring &&
      noticesQuery.hasNextPage &&
      !noticesQuery.isFetchNextPageError &&
      !noticesQuery.isRefetchError,
    isLoading: noticesQuery.isFetching,
    onIntersect: () => {
      if (noticesQuery.isFetching) return
      return noticesQuery.fetchNextPage({ cancelRefetch: false })
    },
  })
  const {
    data,
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    isRefetchError,
    fetchNextPage,
  } = noticesQuery
  useEffect(() => {
    const target = restoration
    if (
      !target ||
      !data ||
      isFetching ||
      isFetchNextPageError ||
      isRefetchError
    )
      return
    const frame = requestAnimationFrame(() => {
      const maxScrollY = getPageMaxScrollY()
      if (
        hasNextPage &&
        (data.pages.length < target.pageCount || maxScrollY < target.scrollY)
      ) {
        void fetchNextPage({ cancelRefetch: false })
        return
      }
      scrollPageTo({ top: target.scrollY })
      setRestoration(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [
    data,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    isRefetchError,
    restoration,
  ])

  if (noticesQuery.isError && !noticesQuery.data) {
    throw noticesQuery.error
  }

  const notices = noticesQuery.data?.pages.flatMap((page) => page.notices) ?? []

  const handleRetry = () => {
    if (isFetchNextPageError) {
      void fetchNextPage({ cancelRefetch: false })
    } else {
      void noticesQuery.refetch()
    }
  }

  const handleNoticeClick = (noticeId: number) => {
    saveNoticeListState(noticesQuery.data?.pages.length ?? 1)
    navigate(getNoticeDetailPath(String(noticeId)), {
      state: { fromNoticeList: true },
    })
  }

  return (
    <div className="app-mobile-bottom-nav-content app-mobile-fixed-header-content bg-white">
      <PageFixedArea>
        <Header
          className="app-mobile-fixed-top z-fixed fixed"
          leftAction={
            <IconButton aria-label="뒤로가기" onClick={handleBack} size="xs">
              <BackIcon className="size-6" />
            </IconButton>
          }
          title="공지사항"
        />
      </PageFixedArea>
      {noticesQuery.isPending ? (
        <LoadingScreen className="min-h-[calc(100dvh-159px)]" />
      ) : notices.length === 0 && noticesQuery.isError ? (
        <div
          className="flex flex-col items-center gap-3 px-5 py-7"
          role="alert"
        >
          <p className="typo-body-6">공지사항을 불러오지 못했어요.</p>
          <button
            aria-label="공지사항 다시 불러오기"
            className="typo-body-6 text-primary-200"
            disabled={noticesQuery.isFetching}
            onClick={handleRetry}
            type="button"
          >
            다시 시도
          </button>
        </div>
      ) : notices.length === 0 ? (
        <p className="typo-body-6 px-5 py-7">등록된 공지사항이 없어요.</p>
      ) : (
        <ul>
          {notices.map((notice) => (
            <li className="border-warm-gray-100 border-b" key={notice.noticeId}>
              <button
                className="flex w-full items-start justify-between gap-3 px-5 py-7 text-left"
                onClick={() => handleNoticeClick(notice.noticeId)}
                type="button"
              >
                <span className="flex min-w-0 flex-col gap-2">
                  <span className="typo-sub-header-2 truncate text-black">
                    {notice.title}
                  </span>
                  <span className="typo-body-7 text-primary-200">
                    {formatNoticeLastUpdatedDate(notice)}
                  </span>
                </span>
                <NextIcon
                  aria-hidden="true"
                  className="text-cool-gray-900 size-6 shrink-0"
                />
              </button>
            </li>
          ))}
          {noticesQuery.isFetchNextPageError || noticesQuery.isRefetchError ? (
            <li className="flex justify-center py-6">
              <button
                aria-label={
                  isFetchNextPageError
                    ? '다음 공지 다시 불러오기'
                    : '공지사항 다시 불러오기'
                }
                className="typo-body-6 text-primary-200"
                disabled={noticesQuery.isFetching}
                onClick={handleRetry}
                type="button"
              >
                다시 시도
              </button>
            </li>
          ) : noticesQuery.hasNextPage ? (
            <li aria-hidden="true" className="h-px" ref={loadMoreRef} />
          ) : null}
        </ul>
      )}
    </div>
  )
}
