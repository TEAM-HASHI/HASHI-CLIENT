import { Button } from '@hashi/hds-ui'
import type { ReactNode } from 'react'

import emptyImage from '@/shared/assets/images/empty.webp'
import { cn } from '@/shared/utils'

type EmptyProps = {
  description: ReactNode
  title?: string
  image?: string | null
  className?: string
} & (
  | { actionLabel: string; onAction: () => void }
  | { actionLabel?: never; onAction?: never }
)

export const Empty = ({
  description,
  title,
  image,
  className,
  actionLabel,
  onAction,
}: EmptyProps) => {
  return (
    <div
      className={cn(
        'flex flex-1 flex-col items-center justify-center text-center',
        className,
      )}
    >
      {image !== null && (
        <img
          alt=""
          aria-hidden="true"
          className={cn('shrink-0', image === undefined && 'mb-3 h-19 w-25.25')}
          src={image ?? emptyImage}
        />
      )}
      <div className={cn(!title && 'contents')}>
        {title && (
          <h1 className="typo-sub-header-1 text-cool-gray-900">{title}</h1>
        )}
        <p
          className={
            title
              ? 'typo-body-8 text-cool-gray-500 mt-2'
              : 'typo-header-3 text-primary-200 leading-[1.5]'
          }
        >
          {description}
        </p>
      </div>
      {onAction && (
        <Button
          className="mt-5 w-46.25"
          onClick={onAction}
          size="lg"
          type="button"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
