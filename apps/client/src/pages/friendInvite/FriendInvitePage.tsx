import { BackIcon, CopyIcon, LinkIcon } from '@hashi/hds-icons'
import {
  Button,
  Header,
  IconButton,
  showToast,
  toastQueue,
} from '@hashi/hds-ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { useMyInviteQuery } from '@/features/friendInvite'
import {
  InviteCodeIcon,
  InviteLinkIcon,
  InvitePointCoinsIcon,
} from '@/pages/friendInvite/components/InviteGuideIcons'
import { LoadingScreen } from '@/shared/components/loadingScreen'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { getAuthSessionVersion } from '@/shared/auth/authSession'
import {
  hasInAppBackEntry,
  useNativeBack,
} from '@/shared/navigation/nativeNavigation'
import { copyTextToClipboard } from '@/shared/utils'

const COPY_FAILED_MESSAGE = '복사하지 못했어요. 다시 시도해주세요.'

const copyWithToast = async (
  text: string,
  icon: ReactNode,
  successMessage: string,
  isCurrent: () => boolean,
) => {
  const isCopied = await copyTextToClipboard(text)
  if (!isCurrent()) return

  toastQueue.clear()
  showToast(
    isCopied
      ? { icon, children: successMessage }
      : { children: COPY_FAILED_MESSAGE },
  )
}

const GUIDE_STEPS: { Icon: typeof InviteLinkIcon; text: ReactNode }[] = [
  {
    Icon: InviteLinkIcon,
    text: '내 코드나 초대 링크를 친구에게 보내요.',
  },
  {
    Icon: InviteCodeIcon,
    text: '친구가 가입할 때 초대자 코드를 입력해요.',
  },
  {
    Icon: InvitePointCoinsIcon,
    text: (
      <>
        가입을 완료하면 두 분께{' '}
        <span className="text-primary-400 whitespace-nowrap">각각 4,000P</span>
        를 바로 드려요.
      </>
    ),
  },
]

export const FriendInvitePage = () => {
  const navigate = useNavigate()
  const { state } = useLocation()
  const canReturnToMypage =
    (state as { fromMypage?: boolean } | null)?.fromMypage === true &&
    hasInAppBackEntry()
  const inviteQuery = useMyInviteQuery()
  const active = useRef(true)
  const pending = useRef(false)
  const [isPending, setIsPending] = useState(false)

  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])

  const runAction = async (
    action: (isCurrent: () => boolean) => Promise<void>,
  ) => {
    if (!active.current || pending.current) return
    pending.current = true
    setIsPending(true)
    const sessionVersion = getAuthSessionVersion()
    const isCurrent = () =>
      active.current && sessionVersion === getAuthSessionVersion()
    try {
      await action(isCurrent)
    } finally {
      pending.current = false
      if (active.current) setIsPending(false)
    }
  }

  const handleBack = () => {
    active.current = false
    if (canReturnToMypage) void navigate(-1)
    else void navigate(ROUTES.mypage, { replace: true })
    return 'navigating' as const
  }
  useNativeBack(handleBack, true, 'page', !canReturnToMypage)

  // 조회 실패는 공통 AsyncBoundary 오류 화면(다시 시도)으로 넘긴다.
  if (inviteQuery.error) throw inviteQuery.error
  if (!inviteQuery.data) return <LoadingScreen />

  const { inviteCode, inviteLink } = inviteQuery.data

  const handleCopyCode = () =>
    runAction((isCurrent) =>
      copyWithToast(
        inviteCode,
        <CopyIcon className="size-6" />,
        '코드가 복사되었어요!',
        isCurrent,
      ),
    )

  const handleShareLink = () =>
    runAction(async (isCurrent) => {
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'HASHI 친구 초대',
            text: [
              '일본 맛집, Hashi에서 같이 찾아봐요!',
              '내 초대 코드로 가입을 완료하면 우리 둘 다 4,000P를 받아요.',
              '',
              `초대 코드: ${inviteCode}`,
              inviteLink,
            ].join('\n'),
          })
          if (isCurrent()) {
            toastQueue.clear()
            showToast({ children: '전송이 완료되었어요!' })
          }
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError')
            return
        }
      }

      if (!isCurrent()) return
      await copyWithToast(
        inviteLink,
        <LinkIcon className="size-6" />,
        '링크가 복사되었어요!',
        isCurrent,
      )
    })

  return (
    <div className="app-mobile-fixed-header-content min-h-dvh bg-white">
      <PageFixedArea>
        <Header
          className="app-mobile-fixed-top z-fixed fixed"
          leftAction={
            <IconButton aria-label="뒤로가기" onClick={handleBack} size="xs">
              <BackIcon className="size-6" />
            </IconButton>
          }
          title="친구 초대"
        />
      </PageFixedArea>

      <div className="text-cool-gray-900 px-5 pt-11 pb-10">
        <h1 className="typo-header-1 whitespace-pre-line">
          {'친구도 나도,\n각각 4,000P'}
        </h1>
        <p className="typo-body-7 mt-3 whitespace-pre-line text-[#737a7d]">
          {
            '친구가 내 초대코드를 입력하고 가입하면\n두 사람이 각각 4,000P를 바로 받아요.\n\n다음 예약의 대행 수수료로 사용해보세요.'
          }
        </p>

        <section className="bg-primary-100 mt-9 flex flex-col gap-3.75 rounded-[12px] px-5 py-3.75">
          <h2 className="typo-body-6 leading-5.25">내 초대코드</h2>
          <div className="flex h-12 items-center justify-between gap-3">
            <span className="truncate text-[26px] font-semibold">
              {inviteCode}
            </span>
            <Button
              className="w-18.75 shrink-0"
              onClick={handleCopyCode}
              disabled={isPending}
            >
              복사
            </Button>
          </div>
        </section>

        <Button
          className="mt-6.25"
          onClick={handleShareLink}
          width="full"
          disabled={isPending}
        >
          초대 링크 공유
        </Button>

        <section className="mt-12 px-1">
          <h2 className="typo-body-6 leading-[1.36]">
            포인트는 이렇게 받아요!
          </h2>
          <ol className="mt-3.5 flex flex-col gap-3.25">
            {GUIDE_STEPS.map(({ Icon, text }, index) => (
              <li className="flex items-center gap-2.5" key={index}>
                <Icon aria-hidden="true" className="size-10.75 shrink-0" />
                <span className="typo-body-3 break-keep">{text}</span>
              </li>
            ))}
          </ol>
          <p className="typo-body-7 text-cool-gray-500 mt-3.5 break-keep">
            이미 초대 보상을 받은 친구가 탈퇴 후 90일이 지나기 전에 같은 번호로
            재가입하면 두 분 모두 보상을 다시 받을 수 없어요.
          </p>
        </section>
      </div>
    </div>
  )
}
