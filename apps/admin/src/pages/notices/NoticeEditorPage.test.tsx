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
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NoticeEditorPage } from '@/pages/notices/NoticeEditorPage'
import { noticeApi } from '@/pages/notices/api/noticeApi'

vi.mock('@/pages/notices/api/noticeApi', () => ({
  noticeApi: {
    detail: vi.fn(),
    list: vi.fn(),
    save: vi.fn(),
    publish: vi.fn(),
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

const openEditor = (path = '/admin/notices/7') => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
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
    expect(screen.getByRole('textbox', { name: '공지사항 제목' })).toHaveValue(
      '기존 공지',
    )
    fireEvent.click(screen.getByRole('button', { name: '게시' }))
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
  })

  const openPublication = async () => {
    openEditor()
    fireEvent.click(await screen.findByRole('button', { name: '게시' }))
    return within(screen.getByRole('alertdialog'))
  }

  it('uses the saved notice title and accepts a separate body and advertising choice without sending an unsupported push', async () => {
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
    expect(publish).toBeDisabled()
    fireEvent.submit(publish.closest('form')!)
    expect(noticeApi.publish).not.toHaveBeenCalled()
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
