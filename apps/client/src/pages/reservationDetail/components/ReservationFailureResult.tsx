import { useState } from 'react'
import { CloseSmallIcon } from '@hashi/hds-icons'
import { Button, ImageFallback } from '@hashi/hds-ui'
import type { ReservationDetailResponse } from '@/features/reservation/api/getReservationDetail'
import { formatReservationGuestSummary } from '@/features/reservation/utils/formatReservation'
import { BottomActionBar } from '@/shared/components/bottomActionBar'

const weekdayFormatter = new Intl.DateTimeFormat('ko-KR', {
  weekday: 'short',
})
const timeFormatter = new Intl.DateTimeFormat('ko-KR', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const formatVisit = (reservedAt?: string) => {
  if (!reservedAt) return null
  const date = new Date(reservedAt)
  if (!Number.isFinite(date.getTime())) return null
  return `${date.getMonth() + 1}.${date.getDate()}(${weekdayFormatter.format(date)})·${timeFormatter.format(date)}`
}

const ResultThumbnail = ({ src }: { src?: string }) => {
  const [failed, setFailed] = useState(false)
  const className = 'size-23 shrink-0 rounded-[5px]'
  return src && !failed ? (
    <img
      alt=""
      className={`${className} object-cover`}
      onError={() => setFailed(true)}
      src={src}
    />
  ) : (
    <ImageFallback aria-hidden="true" className={className} markSize="sm" />
  )
}

export const ReservationFailureResult = ({
  reservation,
  onContact,
  onFindAnotherRestaurant,
}: {
  reservation: ReservationDetailResponse
  onContact: () => void
  onFindAnotherRestaurant: () => void
}) => {
  const image =
    reservation.restaurantThumbnailImage?.defaultSource?.url ??
    reservation.restaurantImageUrl
  const category = [
    reservation.restaurantArea,
    reservation.restaurantFoodCategory,
  ]
    .filter(Boolean)
    .join(' · ')
  const visit = [
    formatVisit(reservation.reservedAt),
    formatReservationGuestSummary({
      adult: reservation.adultCount ?? 0,
      teen: reservation.teenCount ?? 0,
      child: reservation.childCount ?? 0,
    }),
  ]
    .filter(Boolean)
    .join('·')

  return (
    <>
      <div className="app-mobile-frame px-5 pt-6.75">
        <h1 className="typo-header-4 text-cool-gray-800">
          이번 예약은 진행이 어려워요
        </h1>
        <div className="border-warm-gray-50 mt-5 rounded-[10px] border px-4 pt-3 pb-5 shadow-[0_0_2px_var(--color-warm-gray-50)]">
          <div className="typo-body-3 text-cool-gray-900 flex items-center gap-1">
            <CloseSmallIcon aria-hidden="true" className="size-5 shrink-0" />
            예약 실패
          </div>
          <div className="mt-2.5 flex gap-4">
            <ResultThumbnail key={image} src={image} />
            <div className="flex min-w-0 flex-col gap-1">
              {category && (
                <p className="typo-body-6 text-primary-200">{category}</p>
              )}
              <p className="typo-sub-header-1 text-cool-gray-900 wrap-anywhere">
                {reservation.restaurantName ||
                  reservation.restaurantNameJa ||
                  '-'}
              </p>
              {visit && (
                <p className="typo-body-3 text-cool-gray-600 mt-auto">
                  {visit}
                </p>
              )}
            </div>
          </div>
        </div>
        <p className="typo-body-6 text-warm-gray-300 mt-4.5">
          현재 추천할 수 있는 식당이 없어요.
          <br />
          다른 식당을 찾아보거나 문의해 주세요.
        </p>
      </div>
      <BottomActionBar
        aria-label="예약 실패 안내"
        className="max-[359px]:[&_button]:px-1"
        startAction={
          <Button variant="neutral" width="full" onClick={onContact}>
            문의하기
          </Button>
        }
        endAction={
          <Button width="full" onClick={onFindAnotherRestaurant}>
            다른 식당 찾아보기
          </Button>
        }
      />
    </>
  )
}
