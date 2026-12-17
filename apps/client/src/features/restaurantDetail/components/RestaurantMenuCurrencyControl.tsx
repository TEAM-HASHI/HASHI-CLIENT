import { CancelIcon, InformationIcon } from '@hashi/hds-icons'
import { Button, IconButton } from '@hashi/hds-ui'
import { useEffect, useId, useRef, useState } from 'react'

import type { RestaurantMenuCurrency } from '@/features/restaurantDetail/types/restaurantDetail'

import { cn } from '@/shared/utils'

export const RestaurantMenuCurrencyControl = ({
  informationAbove = false,
  currency,
  onCurrencyChange,
  canDisplayWon,
}: {
  informationAbove?: boolean
  currency: RestaurantMenuCurrency
  onCurrencyChange: (currency: RestaurantMenuCurrency) => void
  canDisplayWon: boolean
}) => {
  const [isInformationOpen, setIsInformationOpen] = useState(false)
  const informationContainerRef = useRef<HTMLDivElement | null>(null)
  const informationId = useId()
  const informationTriggerRef = useRef<HTMLButtonElement | null>(null)
  const closeInformation = () => {
    setIsInformationOpen(false)
    informationTriggerRef.current?.focus()
  }

  useEffect(() => {
    if (!isInformationOpen) return
    const closeOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !informationContainerRef.current?.contains(event.target) &&
        !informationTriggerRef.current?.contains(event.target)
      )
        setIsInformationOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [isInformationOpen])

  return (
    <div
      className="relative flex shrink-0 items-center"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isInformationOpen) return
        event.preventDefault()
        event.stopPropagation()
        closeInformation()
      }}
    >
      <div className="flex gap-2" role="group" aria-label="가격 표시 통화">
        {(['JPY', 'KRW'] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={currency === value ? 'primary' : 'ghost'}
            aria-pressed={currency === value}
            disabled={value === 'KRW' && !canDisplayWon}
            onClick={() => onCurrencyChange(value)}
            className={cn(
              'typo-body-6 h-6.75 w-16.25 rounded-full px-2',
              currency === value
                ? 'bg-cool-gray-900 text-primary-100'
                : 'border-warm-gray-300 text-warm-gray-300 border',
            )}
          >
            {value === 'JPY' ? '엔화 ¥' : '원화 ₩'}
          </Button>
        ))}
      </div>
      <IconButton
        size="md"
        className="size-11"
        aria-label="환율 안내"
        aria-expanded={isInformationOpen}
        aria-controls={informationId}
        onClick={(event) => {
          informationTriggerRef.current = event.currentTarget
          setIsInformationOpen((open) => !open)
        }}
      >
        <InformationIcon
          aria-hidden="true"
          className="text-warm-gray-300 size-5"
        />
      </IconButton>
      {isInformationOpen && (
        <div
          ref={informationContainerRef}
          id={informationId}
          className={cn(
            'bg-cool-gray-900 text-primary-100 z-raised absolute right-2 flex w-max max-w-[calc(100vw-40px)] items-center gap-1 rounded-full py-1 pr-2 pl-3',
            informationAbove ? 'bottom-full' : 'top-full',
          )}
        >
          <p className="typo-caption-3">
            원화 가격은 매일 고시되는 환율을 기준으로 해요.
          </p>
          <IconButton
            size="xs"
            aria-label="환율 안내 닫기"
            className="size-4"
            onClick={closeInformation}
          >
            <CancelIcon className="size-4" />
          </IconButton>
          <span
            aria-hidden="true"
            className={cn(
              'bg-cool-gray-900 absolute right-2.5 size-2 rotate-45',
              informationAbove ? '-bottom-1' : '-top-1',
            )}
          />
        </div>
      )}
    </div>
  )
}
