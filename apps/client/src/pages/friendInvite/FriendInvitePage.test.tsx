import '@testing-library/jest-dom/vitest'
import { showToast } from '@hashi/hds-ui'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import AsyncBoundary from '@/app/providers/AsyncBoundary'
import { getMyInvite } from '@/features/friendInvite'
import { FriendInvitePage } from '@/pages/friendInvite/FriendInvitePage'
import {
  clearAuthSession,
  startAuthenticatedSession,
} from '@/shared/auth/authSession'
import {
  dispatchNativeBack,
  isBackPreviewBlocked,
} from '@/shared/navigation/nativeNavigation'
import { copyTextToClipboard } from '@/shared/utils'

vi.mock('@/features/friendInvite/api/getMyInvite', () => ({
  getMyInvite: vi.fn(),
}))
vi.mock('@/shared/utils', async () => ({
  ...(await vi.importActual<typeof import('@/shared/utils')>('@/shared/utils')),
  copyTextToClipboard: vi.fn(),
}))
vi.mock('@hashi/hds-ui', async () => ({
  ...(await vi.importActual<typeof import('@hashi/hds-ui')>('@hashi/hds-ui')),
  showToast: vi.fn(),
}))
const navigate = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>(
    'react-router-dom',
  )),
  useNavigate: () => navigate,
}))

const setShare = (share: Navigator['share'] | undefined) => {
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: share,
  })
}

const INVITE = {
  inviteCode: 'HASHI7A2',
  inviteLink: 'https://hashi.kr/invite/HASHI7A2',
}

const renderPage = (state?: { fromMypage: boolean }) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[{ pathname: '/friend-invite', state }]}>
        <AsyncBoundary>
          <FriendInvitePage />
        </AsyncBoundary>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.mocked(copyTextToClipboard).mockResolvedValue(true)
  vi.mocked(getMyInvite).mockResolvedValue(INVITE)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  setShare(undefined)
})

describe('FriendInvitePage', () => {
  it('복사 버튼을 누르면 초대코드를 복사하고 토스트를 보여준다', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '복사' }))

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        expect.objectContaining({ children: '코드가 복사되었어요!' }),
      ),
    )
    expect(copyTextToClipboard).toHaveBeenCalledWith('HASHI7A2')
  })

  it('코드 복사에 실패하면 다시 시도 안내 토스트를 보여준다', async () => {
    vi.mocked(copyTextToClipboard).mockResolvedValueOnce(false)
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '복사' }))

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        children: '복사하지 못했어요. 다시 시도해주세요.',
      }),
    )
  })

  it('공유 미지원으로 링크 복사에 실패해도 다시 시도 안내 토스트를 보여준다', async () => {
    vi.mocked(copyTextToClipboard).mockResolvedValueOnce(false)
    renderPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '초대 링크 공유' }),
    )

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        children: '복사하지 못했어요. 다시 시도해주세요.',
      }),
    )
  })

  it('공유가 완료된 후에만 전송 완료를 안내한다', async () => {
    let finishShare!: () => void
    const share = vi.fn().mockReturnValue(
      new Promise<void>((resolve) => {
        finishShare = resolve
      }),
    )
    setShare(share)
    renderPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '초대 링크 공유' }),
    )

    expect(share).toHaveBeenCalledTimes(1)
    expect(showToast).not.toHaveBeenCalled()
    finishShare()
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        expect.objectContaining({ children: '전송이 완료되었어요!' }),
      ),
    )
    expect(share).toHaveBeenCalledWith({
      title: 'HASHI 친구 초대',
      text: [
        '일본 맛집, Hashi에서 같이 찾아봐요!',
        '내 초대 코드로 가입을 완료하면 우리 둘 다 4,000P를 받아요.',
        '',
        `초대 코드: ${INVITE.inviteCode}`,
        INVITE.inviteLink,
      ].join('\n'),
    })
    expect(copyTextToClipboard).not.toHaveBeenCalled()
  })

  it('공유 시트를 닫으면 복사하거나 토스트를 띄우지 않는다', async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException('canceled', 'AbortError'))
    setShare(share)
    renderPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '초대 링크 공유' }),
    )

    expect(share).toHaveBeenCalledTimes(1)
    await expect(share.mock.results[0].value).rejects.toMatchObject({
      name: 'AbortError',
    })
    expect(showToast).not.toHaveBeenCalled()
    expect(copyTextToClipboard).not.toHaveBeenCalled()
  })

  it.each([
    ['공유 미지원', undefined],
    ['공유 실패', () => Promise.reject(new Error('failed'))],
  ] as const)(
    '%s 시 초대 링크를 복사하고 토스트를 보여준다',
    async (_, share) => {
      setShare(share)
      renderPage()

      fireEvent.click(
        await screen.findByRole('button', { name: '초대 링크 공유' }),
      )

      await waitFor(() =>
        expect(showToast).toHaveBeenCalledWith(
          expect.objectContaining({ children: '링크가 복사되었어요!' }),
        ),
      )
      expect(copyTextToClipboard).toHaveBeenCalledWith(INVITE.inviteLink)
    },
  )

  it.each([
    { idx: 0, state: undefined },
    { idx: 2, state: undefined },
    { idx: 0, state: { fromMypage: true } },
  ])(
    '마이페이지 복귀 기록이 없으면 마이페이지로 대체 이동한다: $idx, $state',
    async ({ idx, state }) => {
      vi.spyOn(window.history, 'state', 'get').mockReturnValue({ idx })
      renderPage(state)

      fireEvent.click(await screen.findByRole('button', { name: '뒤로가기' }))
      expect(navigate).toHaveBeenCalledWith('/mypage', { replace: true })
    },
  )

  it('앱 뒤로가기도 마이페이지로 이동한다', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('HASHINavigation/1')
    vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
    renderPage()
    await screen.findByRole('button', { name: '뒤로가기' })

    expect(isBackPreviewBlocked()).toBe(true)
    expect(dispatchNativeBack()).toEqual({
      intercepted: true,
      navigating: true,
    })
    expect(navigate).toHaveBeenCalledWith('/mypage', { replace: true })
  })

  it.each(['header', 'native'] as const)(
    '마이페이지에서 진입하면 %s 뒤로가기는 기존 기록으로 복귀한다',
    async (back) => {
      vi.spyOn(window.history, 'state', 'get').mockReturnValue({ idx: 1 })
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
        'HASHINavigation/1',
      )
      vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
      renderPage({ fromMypage: true })
      const button = await screen.findByRole('button', { name: '뒤로가기' })

      expect(isBackPreviewBlocked()).toBe(false)
      if (back === 'header') fireEvent.click(button)
      else
        expect(dispatchNativeBack()).toEqual({
          intercepted: true,
          navigating: true,
        })
      expect(navigate).toHaveBeenCalledWith(-1)
    },
  )

  it('친구가 초대코드로 가입하면 즉시 지급되는 보상과 재가입 제한을 안내한다', async () => {
    renderPage()

    expect(
      await screen.findByText(/초대코드를 입력하고 가입하면/),
    ).toHaveTextContent('각각 4,000P')
    expect(screen.getByRole('list')).toHaveTextContent(
      /가입을 완료하면.*각각 4,000P/,
    )
    expect(screen.getByText(/90일/)).toBeInTheDocument()
    expect(screen.queryByText(/첫 예약 결제/)).toBeNull()
  })

  it('조회 중에는 로딩 화면을 보여준다', () => {
    vi.mocked(getMyInvite).mockReturnValue(new Promise(() => {}))
    renderPage()

    expect(screen.getByRole('status')).toHaveTextContent(
      '맛있는 예약을 준비하고 있어요.',
    )
    expect(screen.queryByRole('button', { name: '복사' })).toBeNull()
  })

  it('서버의 초대코드를 보여준다', async () => {
    renderPage()

    expect(await screen.findByText('HASHI7A2')).toBeInTheDocument()
  })

  it('조회에 실패하면 공유·복사 없이 오류 안내를 보여주고 다시 시도하면 재조회한다', async () => {
    vi.mocked(getMyInvite).mockRejectedValueOnce(new Error('fail'))
    renderPage()

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '복사' })).toBeNull()
    expect(screen.queryByRole('button', { name: '초대 링크 공유' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))

    expect(await screen.findByText('HASHI7A2')).toBeInTheDocument()
    expect(getMyInvite).toHaveBeenCalledTimes(2)
  })

  it('공유 중 다시 누르거나 코드를 복사해도 작업을 중복 실행하지 않는다', async () => {
    let cancel!: (reason: unknown) => void
    const share = vi
      .fn()
      .mockReturnValueOnce(
        new Promise<void>((_, reject) => {
          cancel = reject
        }),
      )
      .mockRejectedValue(
        new DOMException('already sharing', 'InvalidStateError'),
      )
    setShare(share)
    renderPage()
    const button = await screen.findByRole('button', { name: '초대 링크 공유' })
    fireEvent.click(button)
    fireEvent.click(button)
    fireEvent.click(screen.getByRole('button', { name: '복사' }))
    expect(button).toBeDisabled()
    expect(screen.getByRole('button', { name: '복사' })).toBeDisabled()
    await act(async () => {
      cancel(new DOMException('canceled', 'AbortError'))
    })
    expect(share).toHaveBeenCalledTimes(1)
    expect(copyTextToClipboard).not.toHaveBeenCalled()
    expect(showToast).not.toHaveBeenCalled()
    expect(button).toBeEnabled()
  })

  it('코드 복사 중에는 재복사와 공유를 막고 완료 후 다시 사용할 수 있다', async () => {
    let finish!: (copied: boolean) => void
    vi.mocked(copyTextToClipboard).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finish = resolve
      }),
    )
    const share = vi.fn().mockResolvedValue(undefined)
    setShare(share)
    renderPage()
    const button = await screen.findByRole('button', { name: '복사' })
    fireEvent.click(button)
    fireEvent.click(button)
    fireEvent.click(screen.getByRole('button', { name: '초대 링크 공유' }))
    expect(button).toBeDisabled()
    expect(
      screen.getByRole('button', { name: '초대 링크 공유' }),
    ).toBeDisabled()
    await act(async () => {
      finish(true)
    })
    expect(copyTextToClipboard).toHaveBeenCalledTimes(1)
    expect(share).not.toHaveBeenCalled()
    expect(showToast).toHaveBeenCalledTimes(1)
    expect(button).toBeEnabled()
  })

  it.each(['success', 'failure'] as const)(
    '화면을 벗어난 뒤 늦은 공유 %s는 토스트나 링크 복사를 만들지 않는다',
    async (outcome) => {
      let finish!: () => void
      let fail!: (reason: unknown) => void
      const share = vi.fn().mockReturnValue(
        new Promise<void>((resolve, reject) => {
          finish = resolve
          fail = reject
        }),
      )
      setShare(share)
      const view = renderPage()
      fireEvent.click(
        await screen.findByRole('button', { name: '초대 링크 공유' }),
      )
      view.unmount()
      await act(async () => {
        if (outcome === 'success') finish()
        else fail(new Error('late failure'))
      })
      expect(copyTextToClipboard).not.toHaveBeenCalled()
      expect(showToast).not.toHaveBeenCalled()
    },
  )

  it('화면을 벗어난 뒤 완료된 코드 복사는 다른 화면에 토스트를 띄우지 않는다', async () => {
    let finish!: (copied: boolean) => void
    vi.mocked(copyTextToClipboard).mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        finish = resolve
      }),
    )
    const view = renderPage()
    fireEvent.click(await screen.findByRole('button', { name: '복사' }))
    view.unmount()
    await act(async () => {
      finish(true)
    })
    expect(showToast).not.toHaveBeenCalled()
  })

  it.each(['logout', 'account-change'] as const)(
    '%s 후 이전 회원의 공유 실패는 초대 링크를 복사하지 않는다',
    async (change) => {
      let fail!: (reason: unknown) => void
      setShare(
        vi.fn().mockReturnValue(
          new Promise<void>((_, reject) => {
            fail = reject
          }),
        ),
      )
      renderPage()
      fireEvent.click(
        await screen.findByRole('button', { name: '초대 링크 공유' }),
      )
      await act(async () => {
        if (change === 'logout') clearAuthSession()
        else startAuthenticatedSession('other-test-member', 2)
        fail(new Error('late share failure'))
      })
      expect(copyTextToClipboard).not.toHaveBeenCalled()
      expect(showToast).not.toHaveBeenCalled()
    },
  )

  it.each(['header', 'native'] as const)(
    '%s 뒤로가기 직후 늦은 공유 실패를 무시한다',
    async (back) => {
      let fail!: (reason: unknown) => void
      setShare(
        vi.fn().mockReturnValue(
          new Promise<void>((_, reject) => {
            fail = reject
          }),
        ),
      )
      if (back === 'native') {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
          'HASHINavigation/1',
        )
        vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
      }
      renderPage()
      fireEvent.click(
        await screen.findByRole('button', { name: '초대 링크 공유' }),
      )
      if (back === 'native') dispatchNativeBack()
      else fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
      expect(navigate).toHaveBeenCalledWith('/mypage', { replace: true })
      await act(async () => {
        fail(new Error('late failure during navigation'))
      })
      expect(copyTextToClipboard).not.toHaveBeenCalled()
      expect(showToast).not.toHaveBeenCalled()
    },
  )
})
