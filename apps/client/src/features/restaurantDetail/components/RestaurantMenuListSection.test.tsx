import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RestaurantMenuListSection } from '@/features/restaurantDetail/components/RestaurantMenuListSection'
import { createRestaurantMenusViewModel } from '@/features/restaurantDetail/utils/createRestaurantDetailViewModel'

afterEach(cleanup)
const menus = createRestaurantMenusViewModel([
  {
    menuId: 1,
    name: 'Ramen',
    currency: 'JPY',
    price: 1000,
    wonEstimate: { amount: 8429 },
  },
  { menuId: 2, name: 'Sushi', currency: 'JPY', price: 2000 },
])

describe('menu currency switching', () => {
  it('uses server estimates and preserves yen for missing values, including newly loaded menus', () => {
    const onPressMenuItem = vi.fn()
    const { rerender } = render(
      <RestaurantMenuListSection
        menus={menus}
        onPressMenuItem={onPressMenuItem}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '원화 ₩' }))
    expect(screen.getByRole('button', { name: /Ramen/ })).toHaveTextContent(
      'KRW8,429',
    )
    expect(screen.getByRole('button', { name: /Sushi/ })).toHaveTextContent(
      'JPY2,000',
    )
    const next = createRestaurantMenusViewModel([
      {
        menuId: 3,
        name: 'Tea',
        currency: 'JPY',
        price: 300,
        wonEstimate: { amount: 0 },
      },
    ])
    rerender(
      <RestaurantMenuListSection
        menus={[...menus, ...next]}
        onPressMenuItem={onPressMenuItem}
      />,
    )
    expect(screen.getByRole('button', { name: /Tea/ })).toHaveTextContent(
      'KRW0',
    )
    fireEvent.click(screen.getByRole('button', { name: '엔화 ¥' }))
    expect(screen.getByRole('button', { name: /Ramen/ })).toHaveTextContent(
      'JPY1,000',
    )
    expect(onPressMenuItem).not.toHaveBeenCalled()
  })
  it('keeps yen selected and disables won when every estimate is missing', () => {
    render(
      <RestaurantMenuListSection
        menus={[menus[1]]}
        onPressMenuItem={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: '원화 ₩' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '엔화 ¥' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /Sushi/ })).toHaveTextContent(
      'JPY2,000',
    )
  })
})
