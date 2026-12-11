import type { ChangeEvent, ComponentPropsWithoutRef } from 'react'
import { useId } from 'react'

interface ReservationUnderlineTextFieldProps extends Omit<
  ComponentPropsWithoutRef<'input'>,
  'className' | 'onChange' | 'value'
> {
  label: string
  value: string
  onValueChange: (value: string) => void
}

export const ReservationUnderlineTextField = ({
  label,
  value,
  onValueChange,
  id,
  ...props
}: ReservationUnderlineTextFieldProps) => {
  const generatedId = useId()
  const inputId = id ?? generatedId

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onValueChange(event.target.value)
  }

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label className="typo-sub-header-1 text-black" htmlFor={inputId}>
        {label}
      </label>
      <input
        {...props}
        className="border-warm-gray-100 typo-body-4 placeholder:text-warm-gray-300 text-primary-200 focus:border-primary-200 ios-large-text:h-auto ios-large-text:min-h-11 h-11 w-full border-0 border-b bg-transparent px-0 py-2.5 outline-none"
        id={inputId}
        onChange={handleChange}
        value={value}
      />
    </div>
  )
}
