import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RecentRestaurantsScreen } from '@/pages/mypage/components/RecentRestaurantsScreen'

afterEach(cleanup)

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
})

describe('RecentRestaurantsScreen', () => {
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
