import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ROUTES } from '@/app/router/path'

import { AnywhereReservationPage } from '@/pages/anywhereReservation/AnywhereReservationPage'

const { mockNavigate, mockLocation } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockLocation: { pathname: '/reservations/anywhere', state: null as unknown },
}))

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom')

  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
  }
})

describe('AnywhereReservationPage', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 1, 9))
  })

  afterEach(() => {
    cleanup()
    mockNavigate.mockClear()
    mockLocation.state = null
    vi.useRealTimers()
  })

  it('keeps the reservation CTA disabled before required values are selected', () => {
    render(<AnywhereReservationPage />)

    expect(screen.getByRole('heading', { name: '2026 6월' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '예약하기' })).toBeDisabled()
  })

  it('renders the shared 1000-character request note textarea', () => {
    render(<AnywhereReservationPage />)

    const requestNoteField = screen.getByRole('textbox', {
      name: '요청사항 (선택)',
    })

    expect(requestNoteField.tagName).toBe('TEXTAREA')
    expect(requestNoteField).toHaveAttribute('maxlength', '1000')
    expect(screen.getByText('/1000')).toBeInTheDocument()
  })

  it('keeps time selection disabled until a valid date is selected', () => {
    render(<AnywhereReservationPage />)

    const timeButton = screen.getByRole('button', { name: '11:00' })

    expect(timeButton).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: '2026년 6월 2일' }))

    expect(timeButton).toBeEnabled()
  })

  it('does not keep a time click made before date selection', () => {
    render(<AnywhereReservationPage />)

    fireEvent.change(screen.getByPlaceholderText('식당명을 입력해주세요.'), {
      target: { value: '키츠라멘' },
    })
    fireEvent.change(screen.getByPlaceholderText('식당 주소를 입력해주세요.'), {
      target: { value: '도쿄 키츠라멘 본점' },
    })
    fireEvent.change(
      screen.getByPlaceholderText('예약자 성함을 입력해주세요.'),
      {
        target: { value: '김하시' },
      },
    )
    fireEvent.click(screen.getByRole('button', { name: '어른 인원 늘리기' }))

    const timeButton = screen.getByRole('button', { name: '11:30' })

    fireEvent.click(timeButton)
    fireEvent.click(screen.getByRole('button', { name: '2026년 6월 2일' }))

    const submitButton = screen.getByRole('button', { name: '예약하기' })

    expect(submitButton).toBeDisabled()

    fireEvent.click(timeButton)

    expect(submitButton).toBeEnabled()
  })

  it('clears the selected time when the reservation date changes', () => {
    render(<AnywhereReservationPage />)

    fireEvent.change(screen.getByPlaceholderText('식당명을 입력해주세요.'), {
      target: { value: '키츠라멘' },
    })
    fireEvent.change(screen.getByPlaceholderText('식당 주소를 입력해주세요.'), {
      target: { value: '도쿄 키츠라멘 본점' },
    })
    fireEvent.change(
      screen.getByPlaceholderText('예약자 성함을 입력해주세요.'),
      {
        target: { value: '김하시' },
      },
    )
    fireEvent.click(screen.getByRole('button', { name: '어른 인원 늘리기' }))
    fireEvent.click(screen.getByRole('button', { name: '2026년 6월 2일' }))
    fireEvent.click(screen.getByRole('button', { name: '11:00' }))

    expect(screen.getByRole('button', { name: '예약하기' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: '2026년 6월 3일' }))

    expect(screen.getByRole('button', { name: '예약하기' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '11:00' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('enables submit after required values are selected and navigates with anywhere reservation state', () => {
    render(<AnywhereReservationPage />)

    fireEvent.change(screen.getByPlaceholderText('식당명을 입력해주세요.'), {
      target: { value: '키츠라멘' },
    })
    fireEvent.change(screen.getByPlaceholderText('식당 주소를 입력해주세요.'), {
      target: { value: '도쿄 키츠라멘 본점' },
    })
    fireEvent.change(
      screen.getByPlaceholderText('예약자 성함을 입력해주세요.'),
      {
        target: { value: '김하시' },
      },
    )
    fireEvent.click(screen.getByRole('button', { name: '어른 인원 늘리기' }))
    fireEvent.click(screen.getByRole('button', { name: '2026년 6월 2일' }))
    fireEvent.click(screen.getByRole('button', { name: '11:30' }))
    fireEvent.change(screen.getByRole('textbox', { name: '요청사항 (선택)' }), {
      target: { value: '조용한 자리 부탁드립니다' },
    })

    const submitButton = screen.getByRole('button', { name: '예약하기' })

    expect(submitButton).toBeEnabled()

    fireEvent.click(submitButton)

    expect(mockNavigate).toHaveBeenCalledWith(ROUTES.reservationRequest, {
      state: {
        source: 'anywhere',
        restaurantId: null,
        restaurantName: '키츠라멘',
        restaurantAddress: '도쿄 키츠라멘 본점',
        restaurantImageUrl: null,
        guestName: '김하시',
        guests: {
          adult: 1,
          teen: 0,
          child: 0,
        },
        date: '2026-06-02',
        time: '11:30',
        requestNote: '조용한 자리 부탁드립니다',
      },
    })
  })

  it('uses API length limits and blocks values beyond them before navigation', () => {
    render(<AnywhereReservationPage />)
    const nameField = screen.getByLabelText('식당명')
    const addressField = screen.getByLabelText('식당 주소')
    expect(nameField).toHaveAttribute('maxlength', '100')
    expect(addressField).toHaveAttribute('maxlength', '255')

    fireEvent.change(nameField, { target: { value: '가'.repeat(100) } })
    fireEvent.change(addressField, { target: { value: '나'.repeat(255) } })
    fireEvent.change(screen.getByLabelText('예약자명'), {
      target: { value: '김하시' },
    })
    fireEvent.click(screen.getByRole('button', { name: '어른 인원 늘리기' }))
    fireEvent.click(screen.getByRole('button', { name: '2026년 6월 2일' }))
    fireEvent.click(screen.getByRole('button', { name: '11:30' }))
    const submitButton = screen.getByRole('button', { name: '예약하기' })
    expect(submitButton).toBeEnabled()

    // DOM maxLength를 우회한 값도 form 검증으로 차단한다.
    fireEvent.change(nameField, { target: { value: '가'.repeat(101) } })
    expect(submitButton).toBeDisabled()
    fireEvent.click(submitButton)
    expect(mockNavigate).not.toHaveBeenCalled()
    fireEvent.change(nameField, { target: { value: '가'.repeat(100) } })
    fireEvent.change(addressField, { target: { value: '나'.repeat(256) } })
    expect(submitButton).toBeDisabled()
    fireEvent.change(addressField, { target: { value: '나'.repeat(255) } })
    fireEvent.click(submitButton)
    expect(mockNavigate).toHaveBeenCalledWith(ROUTES.reservationRequest, {
      state: expect.objectContaining({
        restaurantName: '가'.repeat(100),
        restaurantAddress: '나'.repeat(255),
      }),
    })
  })

  it('shows 30-minute time slots like the restaurant reservation page', () => {
    render(<AnywhereReservationPage />)

    expect(screen.getByRole('button', { name: '11:00' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '11:30' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '23:30' })).toBeTruthy()
  })

  it('does not require request note for submit', () => {
    render(<AnywhereReservationPage />)

    fireEvent.change(screen.getByPlaceholderText('식당명을 입력해주세요.'), {
      target: { value: '키츠라멘' },
    })
    fireEvent.change(screen.getByPlaceholderText('식당 주소를 입력해주세요.'), {
      target: { value: '도쿄 키츠라멘 본점' },
    })
    fireEvent.change(
      screen.getByPlaceholderText('예약자 성함을 입력해주세요.'),
      {
        target: { value: '김하시' },
      },
    )
    fireEvent.click(screen.getByRole('button', { name: '어른 인원 늘리기' }))
    fireEvent.click(screen.getByRole('button', { name: '2026년 6월 2일' }))
    fireEvent.click(screen.getByRole('button', { name: '11:30' }))

    expect(screen.getByRole('button', { name: '예약하기' })).toBeEnabled()
  })

  it('disables today and previous dates', () => {
    vi.setSystemTime(new Date(2026, 5, 15, 9))

    render(<AnywhereReservationPage />)

    expect(
      screen.getByRole('button', { name: '2026년 6월 14일' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: '2026년 6월 15일' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: '2026년 6월 16일' }),
    ).toBeEnabled()
  })

  it('confirms exit after editing and keeps values when continuing', () => {
    render(<AnywhereReservationPage />)
    fireEvent.change(screen.getByLabelText('식당명'), {
      target: { value: '키츠라멘' },
    })
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(mockNavigate).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '계속 예약하기' }))
    expect(screen.getByLabelText('식당명')).toHaveValue('키츠라멘')
    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))
    fireEvent.click(screen.getByRole('button', { name: '그만두기' }))
    expect(mockNavigate).toHaveBeenCalledWith(-1)
  })

  it('restores every field when returning with the saved draft', () => {
    mockLocation.state = {
      source: 'anywhere',
      restaurantId: null,
      restaurantName: '키츠라멘',
      restaurantAddress: '도쿄',
      restaurantImageUrl: null,
      guestName: '김하시',
      guests: { adult: 2, teen: 1, child: 0 },
      date: '2026-06-02',
      time: '23:30',
      requestNote: '창가 자리',
    }
    render(<AnywhereReservationPage />)
    expect(screen.getByLabelText('식당명')).toHaveValue('키츠라멘')
    expect(screen.getByLabelText('식당 주소')).toHaveValue('도쿄')
    expect(screen.getByLabelText('예약자명')).toHaveValue('김하시')
    expect(screen.getByLabelText('요청사항 (선택)')).toHaveValue('창가 자리')
    expect(screen.getByRole('button', { name: '예약하기' })).toBeEnabled()
  })

  it('moves back to the previous history entry from the header action', () => {
    render(<AnywhereReservationPage />)

    fireEvent.click(screen.getByRole('button', { name: '뒤로가기' }))

    expect(mockNavigate).toHaveBeenCalledWith(-1)
  })
})
