import { MinusIcon, PlusIcon } from '@hashi/hds-icons'

export interface GuestCounterProps {
  label: string
  value: number
  disabled?: boolean
  onDecrease: () => void
  onIncrease: () => void
  onValueChange: (value: number) => void
}

export const GuestCounter = ({
  label,
  value,
  disabled = false,
  onDecrease,
  onIncrease,
  onValueChange,
}: GuestCounterProps) => {
  const isDecreaseDisabled = disabled || value <= 0
  const isIncreaseDisabled = disabled || value >= 100

  return (
    <div className="flex w-full items-center justify-between gap-4">
      <span className="typo-sub-header-2 text-primary-200 min-w-0 truncate">
        {label}
      </span>
      <div className="bg-secondary-200 flex shrink-0 items-center overflow-hidden rounded-[5px]">
        <button
          aria-label={`${label} 인원 줄이기`}
          className="active:bg-warm-gray-100 flex size-11 items-center justify-center text-black disabled:cursor-not-allowed"
          disabled={isDecreaseDisabled}
          onClick={onDecrease}
          type="button"
        >
          <MinusIcon aria-hidden="true" className="size-6" />
        </button>
        <input
          aria-label={`${label} 인원`}
          className="typo-body-4 text-primary-200 h-11 w-11 min-w-0 bg-transparent text-center outline-none focus-visible:underline"
          disabled={disabled}
          inputMode="numeric"
          pattern="[0-9]*"
          type="text"
          value={value}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const text = event.currentTarget.value
            if (/^\d*$/.test(text)) onValueChange(Number(text))
          }}
        />
        <button
          aria-label={`${label} 인원 늘리기`}
          className="active:bg-warm-gray-100 flex size-11 items-center justify-center text-black disabled:cursor-not-allowed"
          disabled={isIncreaseDisabled}
          onClick={onIncrease}
          type="button"
        >
          <PlusIcon aria-hidden="true" className="size-6" />
        </button>
      </div>
    </div>
  )
}
