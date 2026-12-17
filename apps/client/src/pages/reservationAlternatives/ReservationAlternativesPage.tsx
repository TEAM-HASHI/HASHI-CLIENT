import { BackIcon } from '@hashi/hds-icons'
import { Header, IconButton } from '@hashi/hds-ui'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useParams } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import {
  getReservationDetailPath,
  getRestaurantDetailPath,
  getRestaurantReservationNewPath,
} from '@/app/router/routePaths'
import type { ReservationFormPrefill } from '@/features/reservation/reservationDraft'
import { parseReservationId } from '@/features/reservation/utils/parseReservationId'
import { checkIsRebookExpiredError } from '@/pages/reservationAlternatives/api/startReservationRebook'
import { AlternativeRestaurantList } from '@/pages/reservationAlternatives/components/AlternativeRestaurantList'
import { FailedReservationCard } from '@/pages/reservationAlternatives/components/FailedReservationCard'
import { ReservationAlternativesExpired } from '@/pages/reservationAlternatives/components/ReservationAlternativesExpired'
import { reservationAlternativesQueryKeys } from '@/pages/reservationAlternatives/queries/reservationAlternativesQueryKeys'
import { useReservationAlternativesQuery } from '@/pages/reservationAlternatives/queries/useReservationAlternativesQuery'
import { useStartRebookMutation } from '@/pages/reservationAlternatives/queries/useStartRebookMutation'
import {
  formatFailedReservationSummary,
  splitReservedAt,
} from '@/pages/reservationAlternatives/utils/formatFailedReservationSummary'
import { NotFoundPage } from '@/pages/notFound'
import { goBackOr } from '@/shared/navigation/nativeNavigation'
import { mapRestaurantSummaryToRestaurant } from '@/features/restaurantList/utils/mapRestaurantSummaryToRestaurant'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

const ReservationAlternativesContent = ({
  reservationId,
}: {
  reservationId: number
}) => {
  const navigate = useNavigate()
  const { data } = useReservationAlternativesQuery(reservationId)
  const queryClient = useQueryClient()
  const startRebook = useStartRebookMutation()

  if (data === null) return <NotFoundPage />

  const { reservation } = data
  const { restaurantId } = reservation

  const goHome = () => navigate(ROUTES.home)

  const existingId = data.alternatives.rebookedReservationId
  if (existingId != null) {
    return (
      <Navigate replace to={getReservationDetailPath(String(existingId))} />
    )
  }

  if (data.expired) {
    return <ReservationAlternativesExpired onBrowse={goHome} />
  }

  const restaurant = mapRestaurantSummaryToRestaurant({
    restaurantId: restaurantId ?? undefined,
    area: reservation.restaurantArea ?? undefined,
    foodCategory: reservation.restaurantFoodCategory ?? undefined,
  })
  const { date, time } = splitReservedAt(reservation.reservedAt)
  const guests = {
    adult: reservation.adultCount,
    teen: reservation.teenCount,
    child: reservation.childCount,
  }
  const canRebook =
    data.sameRestaurantAvailable &&
    reservation.reservationType === 'STANDARD' &&
    restaurantId != null

  const handleRebook = () => {
    startRebook.mutate(reservationId, {
      onError: (error) => {
        // 캐시도 만료로 갱신해 다시 들어와도 만료 화면이 유지되게 한다.
        if (checkIsRebookExpiredError(error))
          queryClient.setQueryData(
            reservationAlternativesQueryKeys.detail(reservationId),
            { ...data, expired: true },
          )
      },
      onSuccess: (started) => {
        if (started.rebookedReservationId != null) {
          navigate(
            getReservationDetailPath(String(started.rebookedReservationId)),
          )
          return
        }

        const source = started.reservation
        const { date: startedDate } = splitReservedAt(source.reservedAt)
        const prefill: ReservationFormPrefill = {
          restaurantId: String(source.restaurantId ?? restaurantId),
          guestName: source.reserverName,
          guests: {
            adult: source.adultCount,
            teen: source.teenCount,
            child: source.childCount,
          },
          date: startedDate,
          ...(source.requestNote ? { requestNote: source.requestNote } : {}),
          rebook: {
            reservationId: String(reservationId),
            rejectedTimes: started.rejectedTimes,
            ...(started.rebookToken
              ? { rebookToken: started.rebookToken }
              : {}),
          },
        }

        navigate(
          getRestaurantReservationNewPath(String(prefill.restaurantId)),
          { state: { reservationPrefill: prefill } },
        )
      },
    })
  }

  const handleSelectAlternative = (alternativeId: number) => {
    const prefill: ReservationFormPrefill = {
      restaurantId: String(alternativeId),
      guests,
      date,
      time,
    }

    navigate(getRestaurantDetailPath(String(alternativeId)), {
      state: { reservationPrefill: prefill },
    })
  }

  return (
    <section className="app-mobile-fixed-header-content min-h-dvh pb-10">
      <PageFixedArea>
        <Header
          leftAction={
            <IconButton
              aria-label="이전 페이지로 이동"
              onClick={() => goBackOr(navigate, ROUTES.home)}
              size="xs"
            >
              <BackIcon className="size-6" />
            </IconButton>
          }
          title="예약 상세"
          className="app-mobile-fixed-top z-fixed fixed"
        />
      </PageFixedArea>
      <h1 className="typo-header-4 text-cool-gray-900 mb-4 px-5 pt-6.75">
        요청하신 시간은
        <br />
        예약 가능한 자리가 없어요
      </h1>
      <FailedReservationCard
        details={[restaurant?.region, restaurant?.category]
          .filter(Boolean)
          .join(' · ')}
        canRebook={canRebook}
        imageUrl={reservation.restaurantImageUrl ?? null}
        isRebooking={startRebook.isPending}
        onRebook={handleRebook}
        restaurantName={reservation.restaurantName}
        summary={formatFailedReservationSummary(
          reservation.reservedAt,
          reservation,
        )}
      />
      {canRebook && (
        <p className="typo-body-4 text-warm-gray-300 mt-4 px-5">
          원하는 시간을 선택해 예약을 다시 요청할 수 있어요.
        </p>
      )}
      <AlternativeRestaurantList
        onSelect={handleSelectAlternative}
        restaurants={data.alternatives.restaurants}
      />
    </section>
  )
}

export const ReservationAlternativesPage = () => {
  const params = useParams<{ reservationId: string }>()
  const reservationId = parseReservationId(params.reservationId)

  if (reservationId === null) return <Navigate to={ROUTES.home} replace />

  return <ReservationAlternativesContent reservationId={reservationId} />
}
