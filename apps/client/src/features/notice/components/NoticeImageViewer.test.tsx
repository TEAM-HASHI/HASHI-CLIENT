import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useState } from 'react'
import userEvent from '@testing-library/user-event'

import { NoticeImageViewer } from '@/features/notice/components/NoticeImageViewer'

const ViewerFlow = () => {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>첨부 이미지 열기</button>
      {open ? (
        <NoticeImageViewer
          images={[{ url: '/notice.png', width: 256, height: 256 }]}
          initialIndex={0}
          title="공지"
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}

afterEach(cleanup)

it.each(['Escape', '닫기 버튼'])(
  '%s로 뷰어를 닫으면 첨부 버튼에 포커스를 복원한다',
  async (method) => {
    const user = userEvent.setup()
    const { container } = render(<ViewerFlow />)
    const trigger = screen.getByRole('button', { name: '첨부 이미지 열기' })
    await user.tab()
    expect(trigger).toHaveFocus()
    await user.keyboard('{Enter}')
    const dialog = screen.getByRole('dialog', { name: '공지 이미지 크게 보기' })
    expect(container).not.toContainElement(dialog)
    await waitFor(() =>
      expect(dialog).toContainElement(document.activeElement as HTMLElement),
    )
    await user.tab({ shift: true })
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    if (method === 'Escape') {
      await user.keyboard('{Escape}')
    } else {
      const close = screen.getByRole('button', {
        name: '공지 이미지 크게 보기 닫기',
      })
      close.focus()
      await user.keyboard('{Enter}')
    }
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(trigger).toHaveFocus())
  },
)
