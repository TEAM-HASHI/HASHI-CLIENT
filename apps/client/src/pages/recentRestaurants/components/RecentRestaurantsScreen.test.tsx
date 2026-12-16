import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RecentRestaurantsScreen } from '@/pages/recentRestaurants/components/RecentRestaurantsScreen'

beforeEach(() => {
  vi.stubGlobal(
    'PointerEvent',
    class extends MouseEvent {
      pointerId = 1
      isPrimary = true
    },
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const restaurant = {
  id: 12,
  name: '코코네 돈카츠 신도심점',
  rating: 4.8,
  region: '도쿄',
  category: '돈카츠',
  hours: '평일 · 12:00~19:00',
  price: 'JPY 1,000~2,000',
  images: ['https://example.com/restaurant.jpg'],
  saved: false,
  saveCount: 1234,
}

const actions = () => ({
  onBack: vi.fn(),
  onRestaurantClick: vi.fn(),
  onSave: vi.fn(),
  onDelete: vi.fn(),
  onDeleteAll: vi.fn(),
})

describe('RecentRestaurantsScreen', () => {
  it('목록이 있을 때도 상단에 헤더를 고정하고 그림자를 표시한다', () => {
    render(
      <RecentRestaurantsScreen
        {...actions()}
        state={{ status: 'success', restaurants: [restaurant] }}
      />,
    )
    const header = screen.getByText('최근 본 식당').closest('header')
    expect(header).toHaveClass('shadow-header')
    expect(header?.parentElement).toHaveClass('app-mobile-fixed-top')
  })

  it('목록과 사진에서 해당 식당을 선택하고 저장은 별도로 실행한다', async () => {
    const handlers = actions()
    const user = userEvent.setup()
    render(
      <RecentRestaurantsScreen
        {...handlers}
        state={{ status: 'success', restaurants: [restaurant] }}
      />,
    )
    await user.click(
      screen.getByRole('button', { name: `${restaurant.name} 상세 보기` }),
    )
    await user.click(screen.getByAltText(`${restaurant.name} 사진 1`))
    expect(handlers.onRestaurantClick).toHaveBeenCalledTimes(2)
    expect(handlers.onRestaurantClick).toHaveBeenLastCalledWith(12)
    await user.click(
      screen.getByRole('button', { name: `${restaurant.name} 저장` }),
    )
    expect(handlers.onSave).toHaveBeenCalledWith(12)
    expect(handlers.onRestaurantClick).toHaveBeenCalledTimes(2)
  })

  it('오류에서 재시도를 요청한다', async () => {
    const onRetry = vi.fn()
    render(
      <RecentRestaurantsScreen
        {...actions()}
        state={{ status: 'error', onRetry }}
      />,
    )
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: '다시 시도하기' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('이력이 없으면 빈 상태를 표시하고 마이로 돌아가도록 요청한다', async () => {
    const handlers = actions()
    render(
      <RecentRestaurantsScreen
        {...handlers}
        state={{ status: 'success', restaurants: [] }}
      />,
    )
    expect(screen.getByText('아직 둘러본 맛집이 없어요')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(handlers.onBack).toHaveBeenCalledOnce()
  })

  it('조회 중에는 빈 이력으로 표시하지 않는다', () => {
    render(
      <RecentRestaurantsScreen {...actions()} state={{ status: 'loading' }} />,
    )
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(
      screen.queryByText('아직 둘러본 맛집이 없어요'),
    ).not.toBeInTheDocument()
  })
})

describe('최근 본 이력 삭제', () => {
  it('키보드로 개별 삭제에 접근하고 실행할 수 있다', async () => {
    const handlers = actions()
    const user = userEvent.setup()
    render(
      <RecentRestaurantsScreen
        {...handlers}
        state={{ status: 'success', restaurants: [restaurant] }}
      />,
    )
    const save = screen.getByRole('button', { name: `${restaurant.name} 저장` })
    save.focus()
    await user.tab()
    expect(
      screen.getByRole('button', { name: `${restaurant.name} 이력 삭제` }),
    ).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(handlers.onDelete).toHaveBeenCalledExactlyOnceWith(12)
    expect(handlers.onRestaurantClick).not.toHaveBeenCalled()
  })

  it('키보드로 연 삭제를 Escape로 닫으면 식당 카드로 포커스를 돌려준다', async () => {
    const handlers = actions()
    const user = userEvent.setup()
    render(
      <RecentRestaurantsScreen
        {...handlers}
        state={{ status: 'success', restaurants: [restaurant] }}
      />,
    )
    screen.getByRole('button', { name: `${restaurant.name} 저장` }).focus()
    await user.tab()
    expect(
      screen.getByRole('button', { name: `${restaurant.name} 이력 삭제` }),
    ).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(
      screen.getByRole('button', { name: `${restaurant.name} 상세 보기` }),
    ).toHaveFocus()
    expect(handlers.onDelete).not.toHaveBeenCalled()
    expect(handlers.onRestaurantClick).not.toHaveBeenCalled()
  })

  it('오른쪽 스와이프로 삭제를 열고 상세 이동·저장 없이 해당 이력만 삭제 요청한다', async () => {
    const handlers = actions()
    render(
      <RecentRestaurantsScreen
        {...handlers}
        state={{ status: 'success', restaurants: [restaurant] }}
      />,
    )
    const card = screen.getByRole('button', {
      name: `${restaurant.name} 상세 보기`,
    })
    fireEvent.pointerDown(card, { clientX: 50, clientY: 100, button: 0 })
    fireEvent.pointerUp(card, { clientX: 150, clientY: 105 })
    fireEvent.click(card, { detail: 1 })
    await userEvent
      .setup()
      .click(
        screen.getByRole('button', { name: `${restaurant.name} 이력 삭제` }),
      )
    expect(handlers.onDelete).toHaveBeenCalledExactlyOnceWith(12)
    expect(handlers.onRestaurantClick).not.toHaveBeenCalled()
    expect(handlers.onSave).not.toHaveBeenCalled()
    expect(handlers.onDeleteAll).not.toHaveBeenCalled()
  })

  it('전체 삭제는 현재 페이지의 개별 삭제와 구분해 요청한다', async () => {
    const handlers = actions()
    const { rerender } = render(
      <RecentRestaurantsScreen
        {...handlers}
        state={{ status: 'success', restaurants: [restaurant] }}
      />,
    )
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: '전체 삭제' }))
    expect(handlers.onDeleteAll).toHaveBeenCalledOnce()
    expect(handlers.onDelete).not.toHaveBeenCalled()
    rerender(
      <RecentRestaurantsScreen
        {...handlers}
        state={{ status: 'success', restaurants: [] }}
      />,
    )
    expect(screen.getByText('아직 둘러본 맛집이 없어요')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '전체 삭제' }),
    ).not.toBeInTheDocument()
  })

  it('조회 중·오류에서는 전체 삭제를 제공하지 않는다', () => {
    const handlers = actions()
    const { rerender } = render(
      <RecentRestaurantsScreen {...handlers} state={{ status: 'loading' }} />,
    )
    expect(
      screen.queryByRole('button', { name: '전체 삭제' }),
    ).not.toBeInTheDocument()
    rerender(
      <RecentRestaurantsScreen
        {...handlers}
        state={{ status: 'error', onRetry: vi.fn() }}
      />,
    )
    expect(
      screen.queryByRole('button', { name: '전체 삭제' }),
    ).not.toBeInTheDocument()
  })

  it('세로 스크롤과 사진 가로 탐색은 이력 삭제를 실행하지 않는다', () => {
    const handlers = actions()
    render(
      <RecentRestaurantsScreen
        {...handlers}
        state={{ status: 'success', restaurants: [restaurant] }}
      />,
    )
    const card = screen.getByRole('button', {
      name: `${restaurant.name} 상세 보기`,
    })
    fireEvent.pointerDown(card, { clientX: 50, clientY: 100, button: 0 })
    fireEvent.pointerUp(card, { clientX: 55, clientY: 200 })
    const photo = screen.getByAltText(`${restaurant.name} 사진 1`)
    fireEvent.pointerDown(photo, { clientX: 50, clientY: 100, button: 0 })
    fireEvent.pointerUp(photo, { clientX: 150, clientY: 100 })
    expect(handlers.onDelete).not.toHaveBeenCalled()
    fireEvent.click(card)
    expect(handlers.onRestaurantClick).toHaveBeenCalledWith(12)
  })
})
