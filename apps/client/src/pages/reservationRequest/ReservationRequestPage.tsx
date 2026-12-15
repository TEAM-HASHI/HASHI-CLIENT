import { BackIcon } from '@hashi/hds-icons'
import { Button, Header, IconButton, showToast } from '@hashi/hds-ui'
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import {
  getReservationAlternativesPath,
  getReservationCompletePath,
  getRestaurantReservationNewPath,
} from '@/app/router/routePaths'
import { reservationCompletionQueryKeys } from '@/features/reservation/queries/reservationCompletion'
import { myPointBalanceQueryOptions } from '@/features/point/queries/pointQueryOptions'
import {
  formatReservationDraftDateTime,
  formatReservationGuestSummary,
} from '@/features/reservation/utils/formatReservation'
import { ReservationConfirmDialog } from '@/pages/reservationRequest/components/ReservationConfirmDialog'
import { ReservationNoticeSection } from '@/pages/reservationRequest/components/ReservationNoticeSection'
import { ReservationPointSection } from '@/pages/reservationRequest/components/ReservationPointSection'
import { ReservationRequestInfoSection } from '@/pages/reservationRequest/components/ReservationRequestInfoSection'
import { useCreateReservationMutation } from '@/pages/reservationRequest/hooks/useCreateReservationMutation'
import { useReservationPoint } from '@/pages/reservationRequest/hooks/useReservationPoint'
import { useReservationRequestDraft } from '@/pages/reservationRequest/hooks/useReservationRequestDraft'
import type { ReservationRequestDraft } from '@/pages/reservationRequest/hooks/useReservationRequestDraft'

import { checkIsTodayOrBefore } from '@/shared/utils/date'
import { BottomActionBar } from '@/shared/components/bottomActionBar'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { goBackOr, useNativeBack } from '@/shared/navigation/nativeNavigation'

const ANYWHERE_RESERVATION_FEE = 4_000

interface ReservationRequestContentProps {
  reservationDraft: ReservationRequestDraft
}

const ReservationRequestContent = ({
  reservationDraft,
}: ReservationRequestContentProps) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const isRequestLockedRef = useRef(false)
  const { data: pointBalance } = useSuspenseQuery(myPointBalanceQueryOptions)
  const createReservationMutation = useCreateReservationMutation()
  const paymentAmount =
    reservationDraft.source === 'anywhere'
      ? ANYWHERE_RESERVATION_FEE
      : reservationDraft.reservationFee
  const reservationPoint = useReservationPoint({
    availablePoint: pointBalance.availablePoint,
    paymentAmount,
  })

  const guestText =
    formatReservationGuestSummary(reservationDraft.guests) ?? '0명'
  const visitDateTime = formatReservationDraftDateTime({
    date: reservationDraft.date,
    time: reservationDraft.time,
  })
  const restaurantAddress = reservationDraft.restaurantAddress
  const restaurantImageUrl = reservationDraft.restaurantImageUrl
  const isAnywhereReservation = reservationDraft.source === 'anywhere'

  const handleBackClick = () => {
    navigate(-1)
  }
  useNativeBack(() => {
    if (isRequestLockedRef.current || createReservationMutation.isPending)
      return
    if (isConfirmOpen) setIsConfirmOpen(false)
    else
      return goBackOr(
        navigate,
        reservationDraft.source === 'anywhere'
          ? ROUTES.anywhereReservation
          : getRestaurantReservationNewPath(
              String(reservationDraft.restaurantId),
            ),
      )
  })

  const handleRequestClick = () => {
    setIsConfirmOpen(true)
  }

  const handleConfirmClick = () => {
    if (isRequestLockedRef.current || createReservationMutation.isPending) {
      return
    }

    if (checkIsTodayOrBefore(new Date(`${reservationDraft.date}T00:00:00`))) {
      setIsConfirmOpen(false)
      showToast({
        children: '내일부터 예약할 수 있어요. 날짜를 다시 선택해주세요.',
      })
      // 입력 화면이 저장한 draft와 기존 history entry를 그대로 복원합니다.
      navigate(-1)
      return
    }

    isRequestLockedRef.current = true
    createReservationMutation.mutate(
      {
        draft: reservationDraft,
        usedPoint: reservationPoint.usedPoint,
      },
      {
        onSuccess: (response) => {
          const { reservationId } = response
          setIsConfirmOpen(false)
          if (
            reservationDraft.source !== 'anywhere' &&
            reservationDraft.rebook &&
            response.reservationStatus === 'CANCELED'
          ) {
            queryClient.removeQueries({
              queryKey: reservationCompletionQueryKeys.detail(reservationId),
              exact: true,
            })
            navigate(
              getReservationAlternativesPath(
                reservationDraft.rebook.reservationId,
              ),
              { replace: true },
            )
            return
          }
          queryClient.setQueryData(
            reservationCompletionQueryKeys.detail(reservationId),
            response,
          )
          navigate(getReservationCompletePath(String(reservationId)), {
            replace: true,
          })
        },
        onSettled: () => {
          isRequestLockedRef.current = false
        },
      },
    )
  }

  return (
    <div className="min-h-dvh bg-white pt-18.75 pb-5">
      <PageFixedArea>
        <Header
          className="app-mobile-fixed-top z-fixed fixed"
          leftAction={
            <IconButton
              aria-label="뒤로가기"
              onClick={handleBackClick}
              size="xs"
            >
              <BackIcon className="size-6" />
            </IconButton>
          }
          title="예약하기"
        />
      </PageFixedArea>

      <ReservationRequestInfoSection
        guestName={reservationDraft.guestName}
        guestText={guestText}
        isAnywhereReservation={isAnywhereReservation}
        restaurantAddress={restaurantAddress}
        restaurantImageUrl={restaurantImageUrl}
        restaurantName={reservationDraft.restaurantName}
        visitDateTime={visitDateTime}
      />

      <ReservationPointSection
        finalPaymentAmount={reservationPoint.finalPaymentAmount}
        onPointInputChange={reservationPoint.onPointInputChange}
        onUseAllPointsClick={reservationPoint.onUseAllPointsClick}
        remainingPoint={reservationPoint.remainingPoint}
        usedPoint={reservationPoint.usedPoint}
      />

      <ReservationNoticeSection />

      <BottomActionBar
        aria-label="예약 요청 액션"
        layout="padded"
        endAction={
          <Button
            className="h-[46px]"
            onClick={handleRequestClick}
            size="lg"
            width="full"
          >
            예약 요청
          </Button>
        }
      />

      <ReservationConfirmDialog
        finalPaymentAmount={reservationPoint.finalPaymentAmount}
        guestName={reservationDraft.guestName}
        guestText={guestText}
        isConfirming={createReservationMutation.isPending}
        onConfirm={handleConfirmClick}
        onOpenChange={(nextOpen) => {
          if (!isRequestLockedRef.current) setIsConfirmOpen(nextOpen)
        }}
        open={isConfirmOpen}
        restaurantAddress={restaurantAddress}
        visitDateTime={visitDateTime}
      />
    </div>
  )
}

export const ReservationRequestPage = () => {
  const navigate = useNavigate()
  const reservationDraft = useReservationRequestDraft()

  useEffect(() => {
    if (!reservationDraft) {
      navigate(ROUTES.home, { replace: true })
    }
  }, [navigate, reservationDraft])

  if (!reservationDraft) {
    return null
  }

  return <ReservationRequestContent reservationDraft={reservationDraft} />
}
