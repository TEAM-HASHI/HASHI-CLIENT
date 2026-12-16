import { CheckIcon, CopyIcon } from '@hashi/hds-icons'
import { showToast } from '@hashi/hds-ui'

import type { ReservationDetailResponse } from '@/features/reservation/api/getReservationDetail'
import { formatReservationGuestSummary } from '@/features/reservation/utils/formatReservation'
import { RestaurantImage } from '@/features/restaurantDetail/components/RestaurantImage'
import { isReviewAuthSession } from '@/shared/auth/authSession'
import { REVIEW_READ_ONLY_MESSAGE } from '@/shared/auth/reviewSessionMessage'
import { useReviewAuthSession } from '@/shared/auth/useReviewAuthSession'
import { copyTextToClipboard } from '@/shared/utils'

const visitFormatter = new Intl.DateTimeFormat('ko-KR', {
  month: 'numeric',
  day: 'numeric',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Asia/Tokyo',
})
const deadlineFormatter = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
  timeZone: 'Asia/Seoul',
})
const amountFormatter = new Intl.NumberFormat('ko-KR')

const formatDeadline = (deadline: number) => {
  if (!Number.isFinite(deadline)) return '확인 필요'
  const parts = deadlineFormatter.formatToParts(deadline)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value
  const hour = Number(get('hour'))
  const dayPeriod = hour < 12 ? '오전' : '오후'
  const minute = Number(get('minute'))
  const minuteLabel = minute ? ` ${minute}분` : ''
  return `${get('month')} ${get('day')}일 ${dayPeriod} ${hour % 12 || 12}시${minuteLabel}까지`
}

const formatVisit = (value?: string) => {
  if (!value) return null
  const date = Date.parse(
    /(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : `${value}+09:00`,
  )
  if (!Number.isFinite(date)) return null
  const parts = visitFormatter.formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value
  return `${get('month')}.${get('day')}(${get('weekday')})·${get('hour')}:${get('minute')}`
}

export const ReservationPaymentInfoCard = ({
  deadline,
  reservation,
}: {
  deadline: number
  reservation: ReservationDetailResponse
}) => {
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
  const { amount, depositAccount } = reservation
  const isReview = useReviewAuthSession()
  const accountNumber = depositAccount?.accountNumber?.trim()
  const bankName = depositAccount?.bankName?.trim()
  const holderName = depositAccount?.accountHolder?.trim()
  const canCopyAccount =
    !isReview && Boolean(bankName && accountNumber && holderName)

  const handleCopyAccount = async () => {
    if (!canCopyAccount || !accountNumber || isReviewAuthSession()) return

    const copied = await copyTextToClipboard(accountNumber)
    showToast(
      copied
        ? {
            children: '계좌번호를 복사했어요',
            icon: (
              <CheckIcon aria-hidden="true" className="text-success size-6.5" />
            ),
          }
        : { children: '계좌번호를 복사하지 못했어요. 다시 시도해 주세요.' },
    )
  }

  const rows = [
    {
      label: '입금 금액',
      value:
        typeof amount === 'number' &&
        Number.isSafeInteger(amount) &&
        amount >= 0
          ? `${amountFormatter.format(amount)}원`
          : '확인 필요',
    },
    {
      label: '입금 계좌',
      value: canCopyAccount ? (
        <span className="inline-flex min-w-0 items-center gap-1">
          <span className="wrap-anywhere">
            {bankName} {accountNumber}
          </span>
          <button
            type="button"
            aria-label="계좌번호 복사"
            className="text-warm-gray-100 focus-visible:outline-cool-gray-700 grid size-6 shrink-0 place-items-center rounded-sm focus-visible:outline-2"
            onClick={handleCopyAccount}
          >
            <CopyIcon aria-hidden="true" className="size-4" />
          </button>
        </span>
      ) : isReview ? (
        REVIEW_READ_ONLY_MESSAGE
      ) : (
        '확인 필요'
      ),
    },
    {
      label: '예금주',
      value: isReview ? '-' : canCopyAccount ? holderName : '확인 필요',
    },
    {
      label: '입금 기한',
      value: formatDeadline(deadline),
    },
  ]

  return (
    <div className="border-warm-gray-100 mt-6 rounded-[10px] border px-5 py-5.5">
      <div className="flex gap-4">
        <RestaurantImage
          src={
            reservation.restaurantThumbnailImage?.defaultSource?.url ??
            reservation.restaurantImageUrl
          }
          className="size-23 shrink-0 rounded-[5px] object-cover"
          markSize="sm"
        />
        <div className="flex min-w-0 flex-col gap-1">
          {category && (
            <p className="typo-body-7 text-primary-200">{category}</p>
          )}
          <p className="typo-sub-header-1 text-cool-gray-900 wrap-anywhere">
            {reservation.restaurantName || reservation.restaurantNameJa || '-'}
          </p>
          {visit && (
            <p className="typo-body-3 text-cool-gray-600 mt-auto">{visit}</p>
          )}
        </div>
      </div>
      <div className="border-warm-gray-100 mt-5 border-t pt-5">
        <h2 className="typo-sub-header-1 text-primary-200">입금 안내</h2>
        <dl className="mt-6 space-y-5">
          {rows.map(({ label, value }) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-3"
            >
              <dt className="typo-body-4 text-cool-gray-500 shrink-0">
                {label}
              </dt>
              <dd className="typo-body-3 text-primary-200 min-w-0 text-right wrap-anywhere">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
