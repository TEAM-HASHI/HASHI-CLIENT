import { CloseSmallIcon } from '@hashi/hds-icons'
import { Button, ImageFallback } from '@hashi/hds-ui'

type FailedReservationCardProps = {
  details: string
  restaurantName: string
  imageUrl: string | null
  summary: string
  canRebook: boolean
  isRebooking: boolean
  onRebook: () => void
}

export const FailedReservationCard = ({
  details,
  restaurantName,
  imageUrl,
  summary,
  canRebook,
  isRebooking,
  onRebook,
}: FailedReservationCardProps) => (
  <section
    aria-label="예약 실패 정보"
    className="ring-warm-gray-50 mx-5 rounded-[10px] p-4 ring-1 ring-inset"
  >
    <span className="typo-body-3 text-cool-gray-900 mb-2.5 flex items-center gap-1">
      <CloseSmallIcon aria-hidden="true" className="size-5" />
      예약 실패
    </span>
    <div className="flex min-h-23.5 gap-4">
      {imageUrl ? (
        <img
          alt=""
          className="size-23 shrink-0 rounded-[5px] object-cover"
          src={imageUrl}
        />
      ) : (
        <ImageFallback
          aria-hidden="true"
          className="size-23 shrink-0 rounded-[5px]"
          markSize="sm"
        />
      )}
      <div className="flex min-w-0 flex-col">
        {details && (
          <p className="typo-body-6 text-primary-200 flex min-h-6 items-center wrap-anywhere">
            {details}
          </p>
        )}
        <p className="typo-sub-header-1 text-cool-gray-900 line-clamp-2 wrap-anywhere">
          {restaurantName}
        </p>
        <p className="typo-body-3 text-cool-gray-600 mt-auto text-balance wrap-anywhere break-keep">
          {summary}
        </p>
      </div>
    </div>
    {canRebook && (
      <div className="border-warm-gray-50 mt-3.5 border-t pt-2.75">
        <Button
          disabled={isRebooking}
          onClick={onRebook}
          size="lg"
          type="button"
          width="full"
        >
          다른 시간으로 예약하기
        </Button>
      </div>
    )}
  </section>
)
