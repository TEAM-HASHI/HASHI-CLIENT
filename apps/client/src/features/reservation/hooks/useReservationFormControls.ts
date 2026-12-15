import { useCallback, useMemo, useState } from 'react'

import {
  INITIAL_RESERVATION_GUEST_COUNTS,
  RESERVATION_GUEST_COUNTERS,
} from '@/features/reservation/constants/guest'
import type {
  ReservationGuestCounts,
  ReservationGuestType,
} from '@/features/reservation/constants/guest'
import {
  createDayStart,
  checkIsTodayOrBefore,
  createMonthStart,
  formatDateToLocalDateString,
} from '@/shared/utils/date'

interface ReservationFormInitialValues {
  guestName?: string
  guests: ReservationGuestCounts
  requestNote?: string
  date: string
  time?: string
}

interface UseReservationFormControlsParams {
  initialDraft?: ReservationFormInitialValues | null
  // 서버 형식('YYYY-MM-DDTHH:mm:ss') 그대로. 해당 날짜의 같은 시각만 막는다.
  rejectedTimes?: readonly string[]
  checkIsDateReservable: (date: Date) => boolean
  getTimeSlots: (selectedDate: Date | undefined) => readonly string[]
}

export const useReservationFormControls = ({
  checkIsDateReservable,
  getTimeSlots,
  initialDraft,
  rejectedTimes = [],
}: UseReservationFormControlsParams) => {
  const checkIsDateDisabled = useCallback(
    (date: Date) => {
      const today = new Date()
      const lastDay = new Date(
        today.getFullYear(),
        today.getMonth() + 4,
        0,
      ).getDate()
      const maxDate = new Date(
        today.getFullYear(),
        today.getMonth() + 3,
        Math.min(today.getDate(), lastDay),
      )
      return (
        checkIsTodayOrBefore(date) ||
        createDayStart(date) > maxDate ||
        !checkIsDateReservable(date)
      )
    },
    [checkIsDateReservable],
  )
  const getDisabledTimes = (date: Date | undefined) => {
    if (!date) return []
    const dateText = formatDateToLocalDateString(date)

    return rejectedTimes
      .filter((time) => time.slice(0, 10) === dateText)
      .map((time) => time.slice(11, 16))
  }
  // 선택할 수 없는 날짜는 날짜와 시간을 함께 비운다.
  const [initialDate] = useState(() => {
    const date = initialDraft
      ? new Date(`${initialDraft.date}T00:00:00`)
      : undefined

    return date && !checkIsDateDisabled(date) ? date : undefined
  })
  const [guestName, setGuestName] = useState(initialDraft?.guestName ?? '')
  const [guestCounts, setGuestCounts] = useState<ReservationGuestCounts>(
    initialDraft?.guests ?? INITIAL_RESERVATION_GUEST_COUNTS,
  )
  const [requestNote, setRequestNote] = useState(
    initialDraft?.requestNote ?? '',
  )
  const [visibleMonth, setVisibleMonth] = useState(() =>
    createMonthStart(initialDate ?? new Date()),
  )
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    initialDate,
  )
  const [selectedTime, setSelectedTime] = useState<string | undefined>(() =>
    initialDate &&
    initialDraft?.time &&
    getTimeSlots(initialDate).includes(initialDraft.time) &&
    !getDisabledTimes(initialDate).includes(initialDraft.time)
      ? initialDraft.time
      : undefined,
  )
  const minMonth = createMonthStart(new Date())

  const isSelectedDateValid =
    selectedDate !== undefined && !checkIsDateDisabled(selectedDate)
  const totalGuestCount =
    guestCounts.adult + guestCounts.teen + guestCounts.child
  const isGuestNameValid =
    guestName.trim().length > 0 && guestName.trim().length <= 50
  const timeSlots = useMemo(
    () => getTimeSlots(selectedDate),
    [getTimeSlots, selectedDate],
  )

  const disabledTimeSlots = getDisabledTimes(selectedDate)

  const handleGuestCountChange = (
    guestType: ReservationGuestType,
    update: (value: number) => number,
  ) => {
    setGuestCounts((currentGuestCounts) => ({
      ...currentGuestCounts,
      [guestType]: Math.min(
        100,
        Math.max(0, Math.trunc(update(currentGuestCounts[guestType]))),
      ),
    }))
  }

  const handleTimeSelect = (time: string) => {
    if (
      !isSelectedDateValid ||
      !timeSlots.includes(time) ||
      disabledTimeSlots.includes(time)
    ) {
      return
    }

    setSelectedTime(time)
  }

  const handleDateSelect = (nextDate: Date) => {
    if (selectedDate?.getTime() !== nextDate.getTime()) {
      setSelectedTime(undefined)
    }

    setSelectedDate(nextDate)
  }

  const hasChanges = Boolean(
    guestName || requestNote || totalGuestCount || selectedDate || selectedTime,
  )

  return {
    hasChanges,
    fields: {
      guestName: {
        value: guestName,
        onValueChange: setGuestName,
      },
      requestNote: {
        value: requestNote,
        onValueChange: setRequestNote,
      },
    },
    guestCounters: RESERVATION_GUEST_COUNTERS.map(({ key, label }) => ({
      key,
      label,
      value: guestCounts[key],
      onDecrease: () => handleGuestCountChange(key, (value) => value - 1),
      onIncrease: () => handleGuestCountChange(key, (value) => value + 1),
      onValueChange: (value: number) => {
        if (Number.isFinite(value)) handleGuestCountChange(key, () => value)
      },
    })),
    validity: {
      totalGuestCount,
      isGuestNameValid,
      isSelectedDateValid,
      hasSelectedTime:
        selectedTime !== undefined && timeSlots.includes(selectedTime),
    },
    values: {
      guestCounts,
      selectedDate,
      selectedTime,
    },
    calendar: {
      isDateDisabled: checkIsDateDisabled,
      minMonth,
      visibleMonth,
      selectedDate,
      onDateSelect: handleDateSelect,
      onMonthChange: (nextMonth: Date) => {
        setVisibleMonth(createMonthStart(nextMonth))
      },
    },
    timeSelector: {
      timeSlots,
      disabledTimeSlots,
      selectedTime,
      disabled: !isSelectedDateValid,
      onTimeSelect: handleTimeSelect,
    },
  }
}
