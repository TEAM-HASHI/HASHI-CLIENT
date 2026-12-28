import { Thumbnail } from '@hashi/hds-ui'

interface ReservationRestaurantSummaryProps {
  name: string
  description?: string
  imageUrl?: string | null
}

export const ReservationRestaurantSummary = ({
  name,
  description,
  imageUrl,
}: ReservationRestaurantSummaryProps) => {
  return (
    <section
      aria-label="예약 식당 정보"
      className="-mx-1 flex items-center gap-4"
    >
      <Thumbnail alt={`${name} 식당 이미지`} size="sm" src={imageUrl} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="typo-sub-header-3 truncate text-black" title={name}>
          {name}
        </p>
        {description && (
          <p className="typo-body-8 truncate text-black">{description}</p>
        )}
      </div>
    </section>
  )
}
