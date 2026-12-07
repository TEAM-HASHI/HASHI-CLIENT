import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  RESERVATION_REQUEST_NOTE_MAX_LENGTH,
  ReservationRequestNoteField,
} from '@/features/reservation/components/reservationRequestNoteField/ReservationRequestNoteField'

afterEach(cleanup)

describe('ReservationRequestNoteField', () => {
  it('renders the optional label and 1000-character counter', () => {
    render(<ReservationRequestNoteField onValueChange={vi.fn()} value="" />)

    expect(
      screen.getByRole('textbox', { name: '요청사항 (선택)' }),
    ).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument()
    expect(screen.getByText('/1000')).toBeInTheDocument()
  })

  it('announces the limit only after reaching 1000 characters', () => {
    const view = render(
      <ReservationRequestNoteField onValueChange={vi.fn()} value="" />,
    )
    expect(
      screen.queryByText('최대 1000자까지 입력할 수 있어요.'),
    ).not.toBeInTheDocument()
    view.rerender(
      <ReservationRequestNoteField
        onValueChange={vi.fn()}
        value={'가'.repeat(1000)}
      />,
    )
    expect(screen.getByText('최대 1000자까지 입력할 수 있어요.')).toBeVisible()
  })

  it('passes the next request note to the controlled change callback', () => {
    const handleValueChange = vi.fn()
    render(
      <ReservationRequestNoteField
        onValueChange={handleValueChange}
        value=""
      />,
    )

    fireEvent.change(screen.getByRole('textbox', { name: '요청사항 (선택)' }), {
      target: { value: '창가 자리 부탁드립니다' },
    })

    expect(handleValueChange).toHaveBeenCalledWith('창가 자리 부탁드립니다')
  })

  it('limits typed or pasted content to 1000 characters', () => {
    const handleValueChange = vi.fn()
    render(
      <ReservationRequestNoteField
        onValueChange={handleValueChange}
        value=""
      />,
    )

    const overLimitValue = '가'.repeat(RESERVATION_REQUEST_NOTE_MAX_LENGTH + 1)
    fireEvent.change(screen.getByRole('textbox', { name: '요청사항 (선택)' }), {
      target: { value: overLimitValue },
    })

    expect(handleValueChange).toHaveBeenCalledWith(
      '가'.repeat(RESERVATION_REQUEST_NOTE_MAX_LENGTH),
    )
  })

  it('limits an overlong controlled value and counter to 1000 characters', () => {
    render(
      <ReservationRequestNoteField
        onValueChange={vi.fn()}
        value={'가'.repeat(RESERVATION_REQUEST_NOTE_MAX_LENGTH + 1)}
      />,
    )

    expect(
      screen.getByRole('textbox', { name: '요청사항 (선택)' }),
    ).toHaveValue('가'.repeat(RESERVATION_REQUEST_NOTE_MAX_LENGTH))
    expect(screen.getByText('1000')).toBeInTheDocument()
  })
})
