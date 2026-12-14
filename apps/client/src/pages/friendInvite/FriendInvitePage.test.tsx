import '@testing-library/jest-dom/vitest'
import { showToast } from '@hashi/hds-ui'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import AsyncBoundary from '@/app/providers/AsyncBoundary'
import { getMyInvite } from '@/features/friendInvite'
import { FriendInvitePage } from '@/pages/friendInvite/FriendInvitePage'
import { dispatchNativeBack } from '@/shared/navigation/nativeNavigation'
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

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <AsyncBoundary>
        <FriendInvitePage />
      </AsyncBoundary>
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
    expect(share.mock.calls[0][0].url).toBe(INVITE.inviteLink)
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

  it.each([0, 2])(
    '이전 기록이 %i개여도 뒤로가기는 마이페이지로 이동한다',
    async (idx) => {
      vi.spyOn(window.history, 'state', 'get').mockReturnValue({ idx })
      renderPage()

      fireEvent.click(await screen.findByRole('button', { name: '뒤로가기' }))
      expect(navigate).toHaveBeenCalledWith('/mypage', { replace: true })
    },
  )

  it('앱 뒤로가기도 마이페이지로 이동한다', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('HASHINavigation/1')
    vi.stubGlobal('ReactNativeWebView', { postMessage: vi.fn() })
    renderPage()
    await screen.findByRole('button', { name: '뒤로가기' })

    expect(dispatchNativeBack()).toEqual({
      intercepted: true,
      navigating: true,
    })
    expect(navigate).toHaveBeenCalledWith('/mypage', { replace: true })
  })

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

    expect(screen.getByRole('status')).toHaveTextContent('로딩 중이에요')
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
})
