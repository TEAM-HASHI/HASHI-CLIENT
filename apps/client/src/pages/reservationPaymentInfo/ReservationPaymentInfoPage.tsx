import { BackIcon } from '@hashi/hds-icons'
import { Button, Header, IconButton } from '@hashi/hds-ui'
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'

import { ROUTES } from '@/app/router/path'
import { getReservationDetailPath } from '@/app/router/routePaths'
import { useReservationDetailQuery } from '@/features/reservation/queries/useReservationDetailQuery'
import { parseReservationId } from '@/features/reservation/utils/parseReservationId'
import { NotFoundPage } from '@/pages/notFound'
import { ReservationPaymentInfoCard } from '@/pages/reservationPaymentInfo/ReservationPaymentInfoCard'
import { checkHasHttpStatus, checkIsNotFoundError } from '@/shared/api/apiError'
import { BottomActionBar } from '@/shared/components/bottomActionBar'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'
import { HASHI_KAKAO_CHANNEL_URL } from '@/shared/constants/contact'
import { useNativeBack } from '@/shared/navigation/nativeNavigation'

const usePaymentDeadlinePassed = (deadline: number) => {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (!Number.isFinite(deadline) || deadline <= now) return
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(0, deadline - Date.now()), 2_147_483_647),
    )
    return () => window.clearTimeout(timer)
  }, [deadline, now])

  return deadline <= now
}

export const ReservationPaymentInfoPage = () => {
  const { reservationId: rawId } = useParams()
  const reservationId = parseReservationId(rawId)
  const location = useLocation()
  const navigate = useNavigate()
  const { data: reservation, error } = useReservationDetailQuery(reservationId)
  const deadline = Date.parse(reservation?.paymentDeadline ?? '')
  const deadlinePassed = usePaymentDeadlinePassed(deadline)
  const detailPath =
    reservationId === null
      ? null
      : getReservationDetailPath(String(reservationId))
  const fromNotifications = location.state?.fromNotifications === true
  const shouldRedirect = Boolean(
    reservation &&
    (reservation.reservationStatus !== 'AWAITING_PAYMENT' || deadlinePassed),
  )

  const returnToDetail = () => {
    if (detailPath === null) return
    void navigate(detailPath, { replace: true })
    return 'navigating' as const
  }
  useNativeBack(
    returnToDetail,
    detailPath !== null && !error && !shouldRedirect && !fromNotifications,
    'page',
    true,
  )

  if (
    detailPath === null ||
    checkIsNotFoundError(error) ||
    (checkHasHttpStatus(error) && error.status === 403)
  ) {
    return <NotFoundPage />
  }

  if (error) throw error

  if (reservation?.reservationStatus === 'CANCELED') {
    return (
      <Navigate
        to={{ pathname: ROUTES.myReservations, search: '?status=CANCELED' }}
        replace
      />
    )
  }

  if (shouldRedirect) {
    return <Navigate to={detailPath} replace state={location.state} />
  }

  return (
    <section className="app-mobile-bottom-action-content app-mobile-fixed-header-content min-h-dvh">
      <PageFixedArea>
        <Header
          leftAction={
            <IconButton
              aria-label="이전 페이지로 이동"
              onClick={() =>
                fromNotifications ? navigate(-1) : returnToDetail()
              }
              size="xs"
            >
              <BackIcon className="size-6" />
            </IconButton>
          }
          title="예약 상세"
          className="app-mobile-fixed-top z-fixed fixed"
        />
      </PageFixedArea>
      <div className="app-mobile-frame px-5 pt-6.75">
        {!reservation ? (
          <p className="typo-body-4 text-cool-gray-800" role="status">
            입금 안내를 불러오고 있어요.
          </p>
        ) : (
          <>
            <h1 className="typo-header-4 text-cool-gray-900">
              수수료를 입금하면
              <br />
              예약이 확정돼요
            </h1>
            <ReservationPaymentInfoCard
              deadline={deadline}
              reservation={reservation}
            />
            <div className="typo-body-7 text-warm-gray-300 mt-4.5 leading-[1.36]">
              <p>결제 안내 발송 후 24시간 이내 입금해 주세요.</p>
              <p>미입금 시 예약이 자동 취소될 수 있어요.</p>
            </div>
          </>
        )}
      </div>
      {reservation && (
        <BottomActionBar
          aria-label="수수료 입금 안내"
          startAction={
            <Button
              variant="neutral"
              width="full"
              onClick={() =>
                window.open(HASHI_KAKAO_CHANNEL_URL, '_blank', 'noreferrer')
              }
            >
              문의하기
            </Button>
          }
          endAction={
            <Button
              variant="neutral"
              width="full"
              onClick={() => navigate(ROUTES.home)}
            >
              홈으로 돌아가기
            </Button>
          }
        />
      )}
    </section>
  )
}
