import { BackIcon } from '@hashi/hds-icons'
import { Calendar, Header, IconButton } from '@hashi/hds-ui'
import type { SyntheticEvent } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

import { ReservationExitDialog } from '@/features/reservation/components/ReservationExitDialog'
import { ROUTES } from '@/app/router/path'
import { getRestaurantDetailPath } from '@/app/router/routePaths'
import {
  GuestCounter,
  ReservationBottomBar,
  ReservationRequestNoteField,
  ReservationTimeSelector,
  ReservationUnderlineTextField,
} from '@/features/reservation/components'

import { ReservationRestaurantSummary } from '@/pages/restaurantReservationNew/components/ReservationRestaurantSummary'
import { useReservationRestaurant } from '@/pages/restaurantReservationNew/hooks/useReservationRestaurant'
import { useRestaurantReservationForm } from '@/pages/restaurantReservationNew/hooks/useRestaurantReservationForm'
import { useReservationExit } from '@/features/reservation/hooks/useReservationExit'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

const RESERVATION_FORM_ID = 'restaurant-reservation-new-form'

export const RestaurantReservationNewPage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { restaurantId } = useParams()
  const fallback = restaurantId
    ? getRestaurantDetailPath(restaurantId)
    : ROUTES.home
  const restaurant = useReservationRestaurant(restaurantId)
  const { calendar, fields, guestCounters, submit, timeSelector, hasChanges } =
    useRestaurantReservationForm({ restaurant })

  const exit = useReservationExit(hasChanges, fallback)

  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault()

    const reservationDraft = submit.createReservationDraft()

    if (!reservationDraft) {
      return
    }

    navigate(location.pathname, { replace: true, state: reservationDraft })
    navigate(ROUTES.reservationRequest, {
      state: reservationDraft,
    })
  }

  return (
    <div className="app-mobile-bottom-action-content app-mobile-fixed-header-content min-h-dvh bg-white">
      <PageFixedArea>
        <div className="app-mobile-fixed-top z-fixed bg-white">
          <Header
            leftAction={
              <IconButton aria-label="뒤로가기" onClick={exit.onBack} size="xs">
                <BackIcon className="size-6" />
              </IconButton>
            }
            title="예약하기"
          />
        </div>
      </PageFixedArea>

      <div className="px-6 pt-6.5">
        <ReservationRestaurantSummary
          imageUrl={restaurant.imageUrl}
          name={restaurant.name}
          description={restaurant.description}
        />

        <form
          className="mt-8.75 flex flex-col gap-13.75"
          id={RESERVATION_FORM_ID}
          onSubmit={handleSubmit}
        >
          <ReservationUnderlineTextField
            autoComplete="name"
            label="예약자명"
            name="guestName"
            maxLength={50}
            onValueChange={fields.guestName.onValueChange}
            placeholder="예약자명을 입력해주세요."
            value={fields.guestName.value}
          />

          <section aria-labelledby="reservation-guest-count-heading">
            <h2
              className="typo-sub-header-1 text-black"
              id="reservation-guest-count-heading"
            >
              인원
            </h2>
            <div className="mt-3 flex flex-col gap-3">
              {guestCounters.map((counter) => (
                <GuestCounter
                  key={counter.key}
                  label={counter.label}
                  onDecrease={counter.onDecrease}
                  onIncrease={counter.onIncrease}
                  onValueChange={counter.onValueChange}
                  value={counter.value}
                />
              ))}
            </div>
          </section>

          <section aria-labelledby="reservation-date-heading">
            <h2
              className="typo-sub-header-1 mb-5 text-black"
              id="reservation-date-heading"
            >
              날짜
            </h2>
            <Calendar
              showWeekdays
              isDateDisabled={calendar.isDateDisabled}
              minMonth={calendar.minMonth}
              month={calendar.visibleMonth}
              onDateSelect={calendar.onDateSelect}
              onMonthChange={calendar.onMonthChange}
              selectedDate={calendar.selectedDate}
            />
          </section>

          <section aria-labelledby="reservation-time-heading">
            <h2
              className="typo-sub-header-1 mb-5 text-black"
              id="reservation-time-heading"
            >
              시간
            </h2>
            {timeSelector.disabledTimeSlots.length > 0 && (
              <p className="typo-body-7 text-cool-gray-500 mb-2">
                이전에 예약이 거절된 시간은 선택할 수 없어요.
              </p>
            )}
            <ReservationTimeSelector
              disabled={timeSelector.disabled}
              disabledTimeSlots={timeSelector.disabledTimeSlots}
              onTimeSelect={timeSelector.onTimeSelect}
              selectedTime={timeSelector.selectedTime}
              timeSlots={timeSelector.timeSlots}
            />
          </section>

          <ReservationRequestNoteField
            onValueChange={fields.requestNote.onValueChange}
            value={fields.requestNote.value}
          />
        </form>
      </div>

      <ReservationExitDialog {...exit.dialog} />
      <ReservationBottomBar
        disabled={!submit.canSubmit}
        formId={RESERVATION_FORM_ID}
      />
    </div>
  )
}
