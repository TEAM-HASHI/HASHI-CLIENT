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
import { copyTextToClipboard } from '@/shared/utils'

vi.mock('@/features/friendInvite/api/getMyInvite', () => ({
  getMyInvite: vi.fn(),
}))
vi.mock('@/shared/utils', async () => ({
  ...(await vi.importActual<typeof import('@/shared/utils')>('@/shared/utils')),
  copyTextToClipboard: vi.fn().mockResolvedValue(true),
}))
vi.mock('@hashi/hds-ui', async () => ({
  ...(await vi.importActual<typeof import('@hashi/hds-ui')>('@hashi/hds-ui')),
  showToast: vi.fn(),
}))
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>(
    'react-router-dom',
  )),
  useNavigate: () => vi.fn(),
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
  vi.mocked(getMyInvite).mockResolvedValue(INVITE)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  setShare(undefined)
})

describe('FriendInvitePage', () => {
  it('복사 버튼을 누르면 초대코드를 복사하고 토스트를 보여준다', async () => {
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: '복사' }))

    await waitFor(() => expect(showToast).toHaveBeenCalledTimes(1))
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

  it('공유를 지원하면 초대 링크를 공유 시트로 보낸다', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    setShare(share)
    renderPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '초대 링크 공유' }),
    )

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1))
    expect(share.mock.calls[0][0].url).toBe(INVITE.inviteLink)
    expect(copyTextToClipboard).not.toHaveBeenCalled()
  })

  it('공유 시트를 닫으면 링크를 복사하지 않는다', async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException('canceled', 'AbortError'))
    setShare(share)
    renderPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '초대 링크 공유' }),
    )

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1))
    expect(copyTextToClipboard).not.toHaveBeenCalled()
  })

  it('공유를 지원하지 않으면 초대 링크를 복사하고 토스트를 보여준다', async () => {
    renderPage()

    fireEvent.click(
      await screen.findByRole('button', { name: '초대 링크 공유' }),
    )

    await waitFor(() => expect(showToast).toHaveBeenCalledTimes(1))
    expect(copyTextToClipboard).toHaveBeenCalledWith(INVITE.inviteLink)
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
})
