import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GuestCounter } from '@/features/reservation/components/guestCounter/GuestCounter'

describe('GuestCounter', () => {
  afterEach(() => {
    cleanup()
  })

  it('accepts a directly typed guest count without invoking increment actions', () => {
    const onValueChange = vi.fn()
    render(
      <GuestCounter
        label="어른"
        value={2}
        onDecrease={vi.fn()}
        onIncrease={vi.fn()}
        onValueChange={onValueChange}
      />,
    )
    const input = screen.getByRole('textbox', { name: '어른 인원' })
    fireEvent.change(input, { target: { value: '12' } })
    expect(onValueChange).toHaveBeenCalledWith(12)
    fireEvent.change(input, { target: { value: 'invalid' } })
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('calls decrease and increase callbacks when controls are clicked', () => {
    const handleDecrease = vi.fn()
    const handleIncrease = vi.fn()

    render(
      <GuestCounter
        onValueChange={vi.fn()}
        label="청소년"
        value={1}
        onDecrease={handleDecrease}
        onIncrease={handleIncrease}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '청소년 인원 줄이기' }))
    fireEvent.click(screen.getByRole('button', { name: '청소년 인원 늘리기' }))

    expect(handleDecrease).toHaveBeenCalledTimes(1)
    expect(handleIncrease).toHaveBeenCalledTimes(1)
  })

  it('keeps decrease disabled at zero while increase remains available', () => {
    const handleDecrease = vi.fn()
    const handleIncrease = vi.fn()

    render(
      <GuestCounter
        onValueChange={vi.fn()}
        label="어린이"
        value={0}
        onDecrease={handleDecrease}
        onIncrease={handleIncrease}
      />,
    )

    const decreaseButton = screen.getByRole('button', {
      name: '어린이 인원 줄이기',
    })
    const increaseButton = screen.getByRole('button', {
      name: '어린이 인원 늘리기',
    })

    expect(decreaseButton).toBeDisabled()
    expect(increaseButton).toBeEnabled()

    fireEvent.click(decreaseButton)
    fireEvent.click(increaseButton)

    expect(handleDecrease).not.toHaveBeenCalled()
    expect(handleIncrease).toHaveBeenCalledTimes(1)
  })

  it('disables both controls when disabled', () => {
    render(
      <GuestCounter
        onValueChange={vi.fn()}
        disabled
        label="어른"
        value={3}
        onDecrease={() => undefined}
        onIncrease={() => undefined}
      />,
    )

    expect(screen.getByRole('textbox', { name: '어른 인원' })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: '어른 인원 줄이기' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: '어른 인원 늘리기' }),
    ).toBeDisabled()
  })
})
