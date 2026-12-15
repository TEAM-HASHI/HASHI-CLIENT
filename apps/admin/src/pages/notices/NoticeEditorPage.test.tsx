import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NoticeEditorPage } from '@/pages/notices/NoticeEditorPage'
import { noticeApi } from '@/pages/notices/api/noticeApi'
import { AdminApiRequestError } from '@/shared/api/apiResponse'
import { noticeKeys } from '@/pages/notices/queries/noticeQueries'

vi.mock('@/pages/notices/api/noticeApi', () => ({
  noticeApi: {
    detail: vi.fn(),
    list: vi.fn(),
    save: vi.fn(),
    publish: vi.fn(),
    sendPush: vi.fn(),
    delete: vi.fn(),
  },
}))
const notice = {
  noticeId: 7,
  title: '기존 공지',
  status: 'DRAFT',
  body: [
    {
      type: 'PARAGRAPH' as const,
      items: [[{ text: '기존 본문', bold: true, href: '/terms' }]],
    },
  ],
  images: [{ assetId: 'second' }, { assetId: 'first' }],
}

const openEditor = (
  path = '/admin/notices/7',
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  }),
) => {
  const router = createMemoryRouter(
    [
      { path: '/admin/notices/new', element: <NoticeEditorPage /> },
      { path: '/admin/notices/:noticeId', element: <NoticeEditorPage /> },
      { path: '/admin/notices', element: <p>공지사항 목록</p> },
    ],
    { initialEntries: ['/admin/notices', path] },
  )
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

describe('notice save and publication', () => {
  beforeEach(() => {
    vi.mocked(noticeApi.detail).mockReset().mockResolvedValue(notice)
    vi.mocked(noticeApi.save).mockReset()
    vi.mocked(noticeApi.publish).mockReset()
    vi.mocked(noticeApi.sendPush).mockReset().mockResolvedValue(null)
  })

  it('keeps edited text, formatting and existing attachment order after save failure', async () => {
    vi.mocked(noticeApi.save)
      .mockRejectedValueOnce(new Error('저장 실패'))
      .mockResolvedValueOnce({ ...notice, title: '수정 공지' })
    openEditor()
    const title = await screen.findByRole('textbox', { name: '공지사항 제목' })
    fireEvent.change(title, { target: { value: '수정 공지' } })
    expect(screen.getByRole('button', { name: '게시' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }))
    await screen.findByText('저장 실패')
    expect(title).toHaveValue('수정 공지')
    expect(noticeApi.save).toHaveBeenLastCalledWith(7, {
      type: 'NOTICE',
      title: '수정 공지',
      body: notice.body,
      imageAssetIds: ['second', 'first'],
    })
    expect(noticeApi.publish).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '게시' })).toBeEnabled(),
    )
    expect(noticeApi.save).toHaveBeenCalledTimes(2)
  })

  it('prevents duplicate creation and retries publication without creating another draft', async () => {
    let resolveSave!: (value: typeof notice) => void
    vi.mocked(noticeApi.save).mockReturnValue(
      new Promise((resolve) => {
        resolveSave = resolve
      }),
    )
    vi.mocked(noticeApi.publish)
      .mockRejectedValueOnce(new Error('게시 실패'))
      .mockResolvedValueOnce({ ...notice, status: 'PUBLISHED' })
    const router = openEditor('/admin/notices/new')
    fireEvent.change(screen.getByRole('textbox', { name: '공지사항 제목' }), {
      target: { value: '새 공지' },
    })
    fireEvent.change(
      screen.getByRole('textbox', {
        name: '본문 1 항목 1 텍스트 1',
      }),
      { target: { value: '새 본문' } },
    )
    const form = screen
      .getByRole('button', { name: '임시 저장' })
      .closest('form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    await waitFor(() => expect(noticeApi.save).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('combobox', { name: '공지 유형' })).toBeDisabled()
    await act(async () => resolveSave(notice))
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/admin/notices/7'),
    )
    fireEvent.click(await screen.findByRole('button', { name: '게시' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '게시',
      }),
    )
    await screen.findByText('게시 실패')
    expect(
      screen.getByRole('textbox', { name: '공지사항 제목', hidden: true }),
    ).toHaveValue('기존 공지')
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: '게시',
      }),
    )
    await screen.findByText('게시됨')
    expect(noticeApi.save).toHaveBeenCalledTimes(1)
    expect(noticeApi.publish).toHaveBeenCalledTimes(2)
  })

  it('keeps unsaved inputs when browser back is canceled', async () => {
    const router = openEditor()
    const title = await screen.findByRole('textbox', { name: '공지사항 제목' })
    fireEvent.change(title, { target: { value: '작성 중' } })
    await act(async () => {
      await router.navigate(-1)
    })
    fireEvent.click(screen.getByRole('button', { name: '계속 작성' }))
    expect(title).toHaveValue('작성 중')
    expect(router.state.location.pathname).toBe('/admin/notices/7')
    expect(noticeApi.save).not.toHaveBeenCalled()
  })
})

describe('notice type selection', () => {
  beforeEach(() => {
    vi.mocked(noticeApi.detail).mockReset().mockResolvedValue(notice)
    vi.mocked(noticeApi.save).mockReset()
    vi.mocked(noticeApi.publish).mockReset()
    vi.mocked(noticeApi.sendPush).mockReset().mockResolvedValue(null)
  })

  it('creates a notice with the selected type', async () => {
    openEditor('/admin/notices/new')
    fireEvent.change(screen.getByRole('combobox', { name: '공지 유형' }), {
      target: { value: 'EVENT' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: '공지사항 제목' }), {
      target: { value: '이벤트' },
    })
    fireEvent.change(
      screen.getByRole('textbox', { name: '본문 1 항목 1 텍스트 1' }),
      { target: { value: '내용' } },
    )
    vi.mocked(noticeApi.save).mockRejectedValueOnce(new Error('저장 실패'))
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }))
    await screen.findByText('저장 실패')
    expect(noticeApi.save).toHaveBeenLastCalledWith(
      null,
      expect.objectContaining({ type: 'EVENT' }),
    )
    expect(screen.getByRole('combobox', { name: '공지 유형' })).toHaveValue(
      'EVENT',
    )
  })

  it('loads and saves the existing notice type, and warns before discarding type changes', async () => {
    vi.mocked(noticeApi.detail).mockResolvedValue({ ...notice, type: 'UPDATE' })
    openEditor()
    const type = await screen.findByRole('combobox', { name: '공지 유형' })
    expect(type).toHaveValue('UPDATE')
    expect(screen.getByRole('button', { name: '임시 저장' })).toBeDisabled()
    fireEvent.change(type, { target: { value: 'EVENT' } })
    fireEvent.click(screen.getByRole('link', { name: '목록으로' }))
    await screen.findByText('저장하지 않고 나갈까요?')
    fireEvent.click(screen.getByRole('button', { name: '계속 작성' }))
    vi.mocked(noticeApi.save).mockResolvedValue({ ...notice, type: 'EVENT' })
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }))
    await waitFor(() =>
      expect(noticeApi.save).toHaveBeenLastCalledWith(
        7,
        expect.objectContaining({ type: 'EVENT' }),
      ),
    )
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '임시 저장' })).toBeDisabled(),
    )
  })
})

describe('notice publication push options', () => {
  beforeEach(() => {
    vi.mocked(noticeApi.detail).mockReset().mockResolvedValue(notice)
    vi.mocked(noticeApi.save).mockReset()
    vi.mocked(noticeApi.publish).mockReset()
    vi.mocked(noticeApi.sendPush).mockReset().mockResolvedValue(null)
  })

  const openPublication = async () => {
    openEditor()
    fireEvent.click(await screen.findByRole('button', { name: '게시' }))
    return within(screen.getByRole('alertdialog'))
  }

  it('publishes first and requests push with the entered body and advertising choice', async () => {
    vi.mocked(noticeApi.publish).mockResolvedValue({
      ...notice,
      status: 'PUBLISHED',
    })
    const dialog = await openPublication()
    const sendPush = dialog.getByRole('checkbox', { name: '푸시 알림 발송' })
    expect(sendPush).not.toBeChecked()
    expect(dialog.queryByRole('textbox', { name: '푸시 본문' })).toBeNull()
    fireEvent.click(sendPush)
    const title = dialog.getByRole('textbox', { name: '푸시 제목' })
    expect(title).toHaveValue('기존 공지')
    expect(title).toHaveAttribute('readonly')
    const body = dialog.getByRole('textbox', { name: '푸시 본문' })
    expect(body).toBeRequired()
    fireEvent.change(body, { target: { value: '새로운 이벤트를 확인하세요.' } })
    const advertising = dialog.getByRole('checkbox', { name: '광고성 푸시' })
    expect(advertising).not.toBeChecked()
    fireEvent.click(advertising)
    expect(advertising).toBeChecked()
    const publish = dialog.getByRole('button', { name: '게시' })
    expect(publish).toBeEnabled()
    fireEvent.click(publish)
    await screen.findByText('푸시 발송 요청이 접수되었습니다.')
    expect(noticeApi.publish).toHaveBeenCalledTimes(1)
    expect(noticeApi.sendPush).toHaveBeenCalledExactlyOnceWith(7, {
      body: '새로운 이벤트를 확인하세요.',
      advertising: true,
    })
    expect(
      vi.mocked(noticeApi.publish).mock.invocationCallOrder[0],
    ).toBeLessThan(vi.mocked(noticeApi.sendPush).mock.invocationCallOrder[0])
  })

  it('publishes only the notice after push is deselected, even with a blank push body', async () => {
    vi.mocked(noticeApi.publish).mockResolvedValue({
      ...notice,
      status: 'PUBLISHED',
    })
    const dialog = await openPublication()
    const sendPush = dialog.getByRole('checkbox', { name: '푸시 알림 발송' })
    fireEvent.click(sendPush)
    fireEvent.click(dialog.getByRole('checkbox', { name: '광고성 푸시' }))
    fireEvent.click(sendPush)
    fireEvent.click(dialog.getByRole('button', { name: '게시' }))
    await screen.findByText('게시됨')
    expect(vi.mocked(noticeApi.publish).mock.calls.map(([id]) => id)).toEqual([
      7,
    ])
  })

  it('preserves the entered push body and advertising choice when canceling and reopening', async () => {
    const dialog = await openPublication()
    fireEvent.click(dialog.getByRole('checkbox', { name: '푸시 알림 발송' }))
    fireEvent.change(dialog.getByRole('textbox', { name: '푸시 본문' }), {
      target: { value: '작성 중인 푸시 내용' },
    })
    fireEvent.click(dialog.getByRole('checkbox', { name: '광고성 푸시' }))
    fireEvent.click(dialog.getByRole('button', { name: '취소' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: '게시' }))
    const reopened = within(screen.getByRole('alertdialog'))
    expect(reopened.getByRole('textbox', { name: '푸시 본문' })).toHaveValue(
      '작성 중인 푸시 내용',
    )
    expect(
      reopened.getByRole('checkbox', { name: '광고성 푸시' }),
    ).toBeChecked()
    expect(noticeApi.publish).not.toHaveBeenCalled()
  })

  it('uses the latest saved title when the notice title has changed', async () => {
    vi.mocked(noticeApi.save).mockResolvedValue({
      ...notice,
      title: '저장된 제목',
    })
    openEditor()
    fireEvent.change(
      await screen.findByRole('textbox', { name: '공지사항 제목' }),
      {
        target: { value: '변경한 제목' },
      },
    )
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '게시' })).toBeEnabled(),
    )
    fireEvent.click(screen.getByRole('button', { name: '게시' }))
    const dialog = within(screen.getByRole('alertdialog'))
    fireEvent.click(dialog.getByRole('checkbox', { name: '푸시 알림 발송' }))
    expect(dialog.getByRole('textbox', { name: '푸시 제목' })).toHaveValue(
      '저장된 제목',
    )
  })

  it('keeps published notice edits separate from publication and push options', async () => {
    vi.mocked(noticeApi.detail).mockResolvedValue({
      ...notice,
      status: 'PUBLISHED',
    })
    vi.mocked(noticeApi.save).mockResolvedValue({
      ...notice,
      status: 'PUBLISHED',
      title: '수정된 공지',
    })
    openEditor()
    fireEvent.change(
      await screen.findByRole('textbox', { name: '공지사항 제목' }),
      {
        target: { value: '수정된 공지' },
      },
    )
    fireEvent.click(screen.getByRole('button', { name: '수정 저장' }))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '수정 저장' })).toBeDisabled(),
    )
    expect(screen.queryByRole('button', { name: '게시' })).toBeNull()
    expect(noticeApi.publish).not.toHaveBeenCalled()
  })

  it('locks publication options and prevents repeated submission while publishing', async () => {
    let resolvePublish!: (value: typeof notice) => void
    vi.mocked(noticeApi.publish).mockReturnValue(
      new Promise((resolve) => {
        resolvePublish = resolve
      }),
    )
    const dialog = await openPublication()
    const form = dialog.getByRole('button', { name: '게시' }).closest('form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    await waitFor(() => expect(noticeApi.publish).toHaveBeenCalledTimes(1))
    expect(
      dialog.getByRole('checkbox', { name: '푸시 알림 발송' }),
    ).toBeDisabled()
    expect(dialog.getByRole('button', { name: '취소' })).toBeDisabled()
    await act(async () => resolvePublish({ ...notice, status: 'PUBLISHED' }))
    await screen.findByText('게시됨')
  })
})

const rejectedPush = (status: number, code: string, message: string) =>
  new AdminApiRequestError(status, {
    success: false,
    code,
    message,
    data: null,
    timestamp: '2026-12-14T00:00:00Z',
    path: '/api/v1/admin/notices/7/push',
  })

describe('notice push API recovery', () => {
  beforeEach(() => {
    vi.mocked(noticeApi.detail).mockReset().mockResolvedValue(notice)
    vi.mocked(noticeApi.publish)
      .mockReset()
      .mockResolvedValue({ ...notice, status: 'PUBLISHED' })
    vi.mocked(noticeApi.sendPush).mockReset().mockResolvedValue(null)
  })
  afterEach(() => vi.useRealTimers())

  const openPush = async (published = false, client?: QueryClient) => {
    if (published)
      vi.mocked(noticeApi.detail).mockResolvedValue({
        ...notice,
        status: 'PUBLISHED',
      })
    openEditor(undefined, client)
    fireEvent.click(
      await screen.findByRole('button', {
        name: published ? '푸시 발송' : '게시',
      }),
    )
    const dialog = within(screen.getByRole('alertdialog'))
    if (!published)
      fireEvent.click(dialog.getByRole('checkbox', { name: '푸시 알림 발송' }))
    fireEvent.change(dialog.getByRole('textbox', { name: '푸시 본문' }), {
      target: { value: '알림 본문' },
    })
    return dialog
  }

  it('does not request push if publication fails and retains the push inputs', async () => {
    vi.mocked(noticeApi.publish).mockRejectedValueOnce(new Error('게시 실패'))
    const dialog = await openPush()
    fireEvent.click(dialog.getByRole('button', { name: '게시' }))
    await screen.findByText('게시 실패')
    expect(dialog.getByRole('textbox', { name: '푸시 본문' })).toHaveValue(
      '알림 본문',
    )
    expect(noticeApi.sendPush).not.toHaveBeenCalled()
    expect(dialog.getByRole('button', { name: '게시' })).toBeEnabled()
  })

  it('retains successful publication and retries only the failed push request', async () => {
    vi.mocked(noticeApi.sendPush)
      .mockRejectedValueOnce(rejectedPush(500, 'COMMON-500', '발송 요청 실패'))
      .mockResolvedValueOnce(null)
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const dialog = await openPush(false, client)
    fireEvent.click(dialog.getByRole('checkbox', { name: '광고성 푸시' }))
    fireEvent.click(dialog.getByRole('button', { name: '게시' }))
    await screen.findByText(/공지사항은 게시되었습니다.*발송 요청 실패/)
    expect(screen.getByText('게시됨')).toBeInTheDocument()
    expect(client.getQueryData(noticeKeys.detail(7))).toMatchObject({
      noticeId: 7,
      status: 'PUBLISHED',
    })
    expect(dialog.getByRole('textbox', { name: '푸시 본문' })).toHaveValue(
      '알림 본문',
    )
    expect(dialog.getByRole('checkbox', { name: '광고성 푸시' })).toBeChecked()
    fireEvent.click(dialog.getByRole('button', { name: '푸시 발송' }))
    await screen.findByText('푸시 발송 요청이 접수되었습니다.')
    expect(noticeApi.publish).toHaveBeenCalledTimes(1)
    expect(noticeApi.sendPush).toHaveBeenCalledTimes(2)
  })

  it('does not cache a mismatched publication response or request push', async () => {
    vi.mocked(noticeApi.publish).mockResolvedValueOnce({
      ...notice,
      noticeId: 99,
      status: 'PUBLISHED',
    })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const dialog = await openPush(false, client)
    fireEvent.click(dialog.getByRole('button', { name: '게시' }))
    await screen.findByText(/게시 결과를 확인할 수 없습니다/)
    expect(noticeApi.sendPush).not.toHaveBeenCalled()
    expect(client.getQueryData(noticeKeys.detail(99))).toBeUndefined()
    expect(client.getQueryData(noticeKeys.detail(7))).toMatchObject({
      status: 'DRAFT',
    })
  })

  it.each([
    [409, 'SUPPORT-013', '게시된 공지만'],
    [404, 'SUPPORT-001', '공지사항을 찾을 수 없습니다'],
  ] as const)(
    'keeps %s/%s errors inside the push dialog',
    async (status, code, text) => {
      vi.mocked(noticeApi.sendPush).mockRejectedValueOnce(
        rejectedPush(status, code, '발송 오류'),
      )
      const dialog = await openPush(true)
      fireEvent.click(dialog.getByRole('button', { name: '푸시 발송' }))
      await waitFor(() =>
        expect(dialog.getByRole('alert')).toHaveTextContent(text),
      )
      expect(dialog.getByRole('textbox', { name: '푸시 본문' })).toHaveValue(
        '알림 본문',
      )
      expect(noticeApi.publish).not.toHaveBeenCalled()
      expect(noticeApi.sendPush).toHaveBeenCalledTimes(1)
    },
  )

  it.each(['   ', '가'.repeat(201), '😀'.repeat(101)])(
    'blocks invalid push text before publishing (%s)',
    async (body) => {
      const dialog = await openPush()
      fireEvent.change(dialog.getByRole('textbox', { name: '푸시 본문' }), {
        target: { value: body },
      })
      const button = dialog.getByRole('button', { name: '게시' })
      expect(button).toBeDisabled()
      fireEvent.submit(button.closest('form')!)
      expect(noticeApi.publish).not.toHaveBeenCalled()
      expect(noticeApi.sendPush).not.toHaveBeenCalled()
    },
  )

  it('accepts 200 UTF-16 units and sends false advertising explicitly for an already published notice', async () => {
    const dialog = await openPush(true)
    fireEvent.change(dialog.getByRole('textbox', { name: '푸시 본문' }), {
      target: { value: '😀'.repeat(100) },
    })
    fireEvent.click(dialog.getByRole('button', { name: '푸시 발송' }))
    await screen.findByText('푸시 발송 요청이 접수되었습니다.')
    expect(noticeApi.sendPush).toHaveBeenCalledExactlyOnceWith(7, {
      body: '😀'.repeat(100),
      advertising: false,
    })
    expect(noticeApi.publish).not.toHaveBeenCalled()
  })

  it('handles the one-minute conflict without automatic retry, then permits a manual request', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.mocked(noticeApi.sendPush)
      .mockRejectedValueOnce(
        rejectedPush(
          409,
          'SUPPORT-014',
          '방금 푸시 발송을 요청한 공지입니다. 1분 뒤에 다시 시도해주세요',
        ),
      )
      .mockResolvedValueOnce(null)
    const dialog = await openPush(true)
    fireEvent.click(dialog.getByRole('button', { name: '푸시 발송' }))
    await screen.findByRole('alert')
    const button = dialog.getByRole('button', { name: '푸시 발송' })
    expect(button).toBeDisabled()
    fireEvent.submit(button.closest('form')!)
    expect(noticeApi.sendPush).toHaveBeenCalledTimes(1)
    await act(async () => vi.advanceTimersByTimeAsync(59_000))
    expect(button).toBeDisabled()
    await act(async () => vi.advanceTimersByTimeAsync(1_000))
    expect(button).toBeEnabled()
    expect(noticeApi.sendPush).toHaveBeenCalledTimes(1)
    fireEvent.click(button)
    await screen.findByText('푸시 발송 요청이 접수되었습니다.')
    expect(noticeApi.sendPush).toHaveBeenCalledTimes(2)
  })

  it.each([502, 504])(
    'keeps a JSON %i gateway outcome uncertain after the cooldown',
    async (status) => {
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
      vi.mocked(noticeApi.sendPush).mockRejectedValueOnce(
        rejectedPush(status, `COMMON-${status}`, '게이트웨이 오류'),
      )
      const dialog = await openPush(true)
      const button = dialog.getByRole('button', { name: '푸시 발송' })
      fireEvent.click(button)
      await screen.findByText(/이미 접수되었을 수 있습니다/)
      expect(button).toBeDisabled()
      fireEvent.submit(button.closest('form')!)
      expect(noticeApi.sendPush).toHaveBeenCalledTimes(1)
      await act(async () => vi.advanceTimersByTimeAsync(59_000))
      expect(button).toBeDisabled()
      await act(async () => vi.advanceTimersByTimeAsync(1_000))
      expect(button).toBeEnabled()
      expect(screen.getByRole('alert')).toHaveTextContent(
        '대기 시간이 끝나도 첫 요청의 실패가 확인된 것은 아닙니다',
      )
      expect(noticeApi.sendPush).toHaveBeenCalledTimes(1)
    },
  )

  it('keeps uncertain network outcomes on cooldown and never retries automatically', async () => {
    vi.mocked(noticeApi.sendPush).mockRejectedValueOnce(
      new TypeError('Failed to fetch'),
    )
    const dialog = await openPush(true)
    fireEvent.click(dialog.getByRole('button', { name: '푸시 발송' }))
    await screen.findByText(/이미 접수되었을 수 있습니다/)
    expect(dialog.getByRole('button', { name: '푸시 발송' })).toBeDisabled()
    expect(noticeApi.sendPush).toHaveBeenCalledTimes(1)
  })

  it('locks inputs and navigation while a push request is pending', async () => {
    let resolvePush!: (value: null) => void
    vi.mocked(noticeApi.sendPush).mockReturnValue(
      new Promise((resolve) => {
        resolvePush = resolve
      }),
    )
    const dialog = await openPush(true)
    const form = dialog
      .getByRole('button', { name: '푸시 발송' })
      .closest('form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    await waitFor(() => expect(noticeApi.sendPush).toHaveBeenCalledTimes(1))
    expect(dialog.getByRole('textbox', { name: '푸시 본문' })).toBeDisabled()
    expect(dialog.getByRole('checkbox', { name: '광고성 푸시' })).toBeDisabled()
    expect(dialog.getByRole('button', { name: '취소' })).toBeDisabled()
    await act(async () => resolvePush(null))
    await screen.findByText('푸시 발송 요청이 접수되었습니다.')
  })
})
