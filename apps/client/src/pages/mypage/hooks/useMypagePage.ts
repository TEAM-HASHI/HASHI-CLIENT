import { resolvePath, useNavigate } from 'react-router-dom'

import { useEventBanners } from '@/pages/mypage/queries/useEventBanners'
import { ROUTES } from '@/app/router/path'
import { useLogoutMutation } from '@/features/auth/hooks/useLogoutMutation'
import { useMyPointBalanceQuery } from '@/features/point'
import { useMyReviewCountQuery } from '@/features/review/queries/useMyReviewCountQuery'
import { useMyProfileSummaryQuery } from '@/features/user'
import {
  createMypagePrimaryMenuItems,
  mypageMenuSections,
} from '@/pages/mypage/constants/mypageMenu'
import type { MypageMenuAction, MypageSummary } from '@/pages/mypage/types'

export const useMypagePage = () => {
  const navigate = useNavigate()
  const logoutMutation = useLogoutMutation(() => {
    navigate(ROUTES.home, {
      replace: true,
      flushSync: true,
      state: { skipAuthGate: true },
    })
  })
  const banners = useEventBanners()
  const myReviewCountQuery = useMyReviewCountQuery()
  const pointBalanceQuery = useMyPointBalanceQuery()
  const profileSummaryQuery = useMyProfileSummaryQuery()
  const queryError =
    profileSummaryQuery.error ??
    pointBalanceQuery.error ??
    myReviewCountQuery.error

  if (queryError) {
    throw queryError
  }

  const isLoading =
    profileSummaryQuery.isPending ||
    pointBalanceQuery.isPending ||
    myReviewCountQuery.isPending

  const summary: MypageSummary = {
    nickname: profileSummaryQuery.data?.nickname ?? '하시',
    profileImageUrl: profileSummaryQuery.data?.profileImageUrl ?? null,
    availablePoint: pointBalanceQuery.data?.availablePoint ?? 0,
    myReviewCount: myReviewCountQuery.data?.myReviewCount ?? 0,
  }
  const primaryMenuItems = createMypagePrimaryMenuItems({
    myReviewCount: summary.myReviewCount,
  })

  const handleProfileEdit = () => {
    navigate(ROUTES.profileEdit)
  }

  const handleMenuAction = (action: MypageMenuAction) => {
    if (action.type === 'logout') {
      if (!logoutMutation.isPending) {
        logoutMutation.mutate()
      }
      return
    }

    if (action.type === 'navigate') {
      if (resolvePath(action.path).pathname === ROUTES.friendInvite) {
        navigate(action.path, { state: { fromMypage: true } })
      } else {
        navigate(action.path)
      }
      return
    }
    if (action.type === 'notification-settings') {
      navigate(ROUTES.notificationSettings)
    }
  }

  return {
    eventBanners: banners.isError ? [] : (banners.data ?? []),
    isLoggingOut: logoutMutation.isPending,
    isLoading,
    menuSections: mypageMenuSections,
    primaryMenuItems,
    summary,
    handleProfileEdit,
    handleMenuAction,
  }
}
