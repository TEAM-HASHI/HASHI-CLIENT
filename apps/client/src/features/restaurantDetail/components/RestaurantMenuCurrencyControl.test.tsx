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
