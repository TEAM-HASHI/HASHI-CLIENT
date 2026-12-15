import { TimeSlotPicker } from '@hashi/hds-ui'

interface ReservationTimeSelectorProps {
  timeSlots: readonly string[]
  disabledTimeSlots?: readonly string[]
  selectedTime?: string
  disabled?: boolean
  onTimeSelect: (time: string) => void
}

export const ReservationTimeSelector = ({
  timeSlots,
  disabledTimeSlots,
  selectedTime,
  disabled = false,
  onTimeSelect,
}: ReservationTimeSelectorProps) => {
  return (
    <TimeSlotPicker
      disabled={disabled}
      disabledTimeSlots={disabledTimeSlots}
      onTimeSelect={onTimeSelect}
      selectedTime={selectedTime}
      timeSlots={timeSlots}
    />
  )
}
