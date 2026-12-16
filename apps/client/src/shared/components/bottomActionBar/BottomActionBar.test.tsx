import '@testing-library/jest-dom/vitest'

import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { BottomActionBar } from '@/shared/components/bottomActionBar'

describe('BottomActionBar', () => {
  it('aligns compact buttons to the top padding without moving the leading action', () => {
    render(
      <BottomActionBar
        aria-label="식당 상세 액션"
        layout="compact"
        leadingAction={<button type="button">좋아요</button>}
        startAction={<button type="button">다시 추천 받기</button>}
        endAction={<button type="button">예약하기</button>}
      />,
    )

    const actionBar = screen.getByRole('group', {
      name: '식당 상세 액션',
    })

    expect(actionBar).not.toHaveClass('app-mobile-bottom-action-padding')
    expect(actionBar).toHaveClass(
      'pt-4',
      'min-h-[calc(var(--app-mobile-bottom-action-height)+var(--safe-area-bottom,0px))]',
    )

    const leading = within(actionBar).getByRole('button', { name: '좋아요' })
    const start = within(actionBar).getByRole('button', {
      name: '다시 추천 받기',
    })
    const end = within(actionBar).getByRole('button', { name: '예약하기' })

    expect(leading).toBeVisible()
    expect(start).toBeVisible()
    expect(end).toBeVisible()
    expect(start.parentElement).toBe(end.parentElement)
    expect(start.parentElement).toHaveClass('self-start')
    expect(leading.parentElement).not.toHaveClass('self-start')
  })

  it('renders only the required end action when optional slots are omitted', () => {
    render(
      <BottomActionBar
        aria-label="프로필 액션"
        endAction={<button type="button">완료</button>}
      />,
    )

    const actionBar = screen.getByRole('group', {
      name: '프로필 액션',
    })

    expect(actionBar).toHaveClass('app-mobile-bottom-action-padding')
    expect(within(actionBar).getAllByRole('button')).toHaveLength(1)
    expect(
      within(actionBar).getByRole('button', { name: '완료' }),
    ).toBeVisible()
  })
})
