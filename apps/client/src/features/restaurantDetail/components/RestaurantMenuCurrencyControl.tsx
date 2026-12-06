import { CancelIcon } from '@hashi/hds-icons'
import { Button, IconButton } from '@hashi/hds-ui'
import { useId, useState } from 'react'

import { cn } from '@/shared/utils'

import informationIcon from '@/shared/assets/images/menu-exchange-information.svg'

export const RestaurantMenuCurrencyControl = ({
  informationAbove = false,
}: {
  informationAbove?: boolean
}) => {
  const [isInformationOpen, setIsInformationOpen] = useState(false)
  const informationId = useId()

  return (
    <div
      className="relative flex shrink-0 items-center"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setIsInformationOpen(false)
      }}
    >
      <div className="flex gap-2" role="group" aria-label="가격 표시 통화">
        <Button
          size="sm"
          aria-pressed
          className="bg-cool-gray-900 typo-body-6 h-6.75 w-16.25 rounded-full px-2"
        >
          엔화 ¥
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-pressed={false}
          disabled
          className="border-warm-gray-300 typo-body-6 h-6.75 w-16.25 rounded-full border px-2"
        >
          원화 ₩
        </Button>
      </div>
      <IconButton
        size="md"
        className="size-11"
        aria-label="환율 안내"
        aria-expanded={isInformationOpen}
        aria-controls={informationId}
        onClick={() => setIsInformationOpen((open) => !open)}
      >
        <img src={informationIcon} alt="" className="size-5" />
      </IconButton>
      {isInformationOpen && (
        <div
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
            onClick={() => setIsInformationOpen(false)}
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
