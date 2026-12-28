import { Dialog } from '@hashi/hds-ui'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { RestaurantMenuCurrencyControl } from '@/features/restaurantDetail/components/RestaurantMenuCurrencyControl'

afterEach(cleanup)

it('closes the currency information with Escape without closing its parent dialog', async () => {
  const user = userEvent.setup()
  render(
    <Dialog.Root defaultOpen>
      <Dialog.Content aria-label="식당 상세">
        <RestaurantMenuCurrencyControl
          currency="JPY"
          canDisplayWon={false}
          onCurrencyChange={vi.fn()}
        />
      </Dialog.Content>
    </Dialog.Root>,
  )

  const trigger = screen.getByRole('button', { name: '환율 안내' })
  await user.click(trigger)
  await user.tab()
  expect(screen.getByRole('button', { name: '환율 안내 닫기' })).toHaveFocus()
  await user.keyboard('{Escape}')

  expect(screen.getByRole('dialog', { name: '식당 상세' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '환율 안내 닫기' })).toBeNull()
  expect(trigger).toHaveFocus()

  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('returns focus to the information trigger after keyboard dismissal', async () => {
  const user = userEvent.setup()
  render(
    <RestaurantMenuCurrencyControl
      currency="JPY"
      canDisplayWon={false}
      onCurrencyChange={vi.fn()}
    />,
  )
  const trigger = screen.getByRole('button', { name: '환율 안내' })
  await user.click(trigger)
  await user.tab()
  await user.keyboard('{Enter}')

  expect(screen.queryByRole('button', { name: '환율 안내 닫기' })).toBeNull()
  expect(trigger).toHaveFocus()
})

it('dismisses on outside input without swallowing the clicked action or moving focus back', async () => {
  const user = userEvent.setup()
  const onOutsideClick = vi.fn()
  const onCurrencyChange = vi.fn()
  render(
    <>
      <RestaurantMenuCurrencyControl
        currency="JPY"
        canDisplayWon
        onCurrencyChange={onCurrencyChange}
      />
      <button onClick={onOutsideClick}>다른 동작</button>
    </>,
  )
  const trigger = screen.getByRole('button', { name: '환율 안내' })
  await user.click(trigger)
  await user.click(
    screen.getByText('원화 가격은 매일 고시되는 환율을 기준으로 해요.'),
  )
  expect(
    screen.getByRole('button', { name: '환율 안내 닫기' }),
  ).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '원화 ₩' }))
  expect(onCurrencyChange).toHaveBeenCalledWith('KRW')
  expect(screen.queryByRole('button', { name: '환율 안내 닫기' })).toBeNull()
  await user.click(trigger)
  const outside = screen.getByRole('button', { name: '다른 동작' })
  await user.click(outside)
  expect(screen.queryByRole('button', { name: '환율 안내 닫기' })).toBeNull()
  expect(onOutsideClick).toHaveBeenCalledTimes(1)
  expect(outside).toHaveFocus()
  await user.click(trigger)
  expect(
    screen.getByRole('button', { name: '환율 안내 닫기' }),
  ).toBeInTheDocument()
})
