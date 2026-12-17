import { BackIcon } from '@hashi/hds-icons'
import { Header, IconButton } from '@hashi/hds-ui'

import { ReservationCancelDialog } from '@/features/reservation/components'
import { reservationNotices } from '@/pages/reservationDetail/constants/reservationNotice'
import { ReservationDetailActionBar } from '@/pages/reservationDetail/components/ReservationDetailActionBar'
import { ReservationNoticeSection } from '@/pages/reservationDetail/components/ReservationNoticeSection'
import { ReservationProgressSection } from '@/pages/reservationDetail/components/ReservationProgressSection'
import { ReservationReceiptInfoCard } from '@/pages/reservationDetail/components/ReservationReceiptInfoCard'
import { ReservationDetailSkeleton } from '@/pages/reservationDetail/components/ReservationDetailSkeleton'
import { ReservationFailureResult } from '@/pages/reservationDetail/components/ReservationFailureResult'
import { useReservationDetailPage } from '@/pages/reservationDetail/hooks/useReservationDetailPage'
import { NotFoundPage } from '@/pages/notFound'
import { PageFixedArea } from '@/shared/components/pageFixedArea/PageFixedArea'

export const ReservationDetailPage = () => {
  const {
    failedReservation,
    viewModel,
    error,
    isInvalidReservationId,
    isLoading,
    isNotFound,
    canCancelReservation,
    isCancelingReservation,
    isCancelDialogOpen,
    handleBack,
    handleCancelDialogOpenChange,
    handleCancelReservation,
    handleConfirmCancelPress,
    handleContact,
    handleFindAnotherRestaurant,
  } = useReservationDetailPage()

  if (isInvalidReservationId || isNotFound) {
    return <NotFoundPage />
  }

  if (error) {
    throw error
  }

  return (
    <section className="app-mobile-bottom-action-content app-mobile-fixed-header-content min-h-dvh">
      <PageFixedArea>
        <Header
          leftAction={
            <IconButton
              aria-label="이전 페이지로 이동"
              onClick={handleBack}
              size="xs"
            >
              <BackIcon className="size-6" />
            </IconButton>
          }
          title="예약 상세"
          className="app-mobile-fixed-top z-fixed fixed"
        />
      </PageFixedArea>
      {failedReservation ? (
        <ReservationFailureResult
          reservation={failedReservation}
          onContact={handleContact}
          onFindAnotherRestaurant={handleFindAnotherRestaurant}
        />
      ) : isLoading || !viewModel ? (
        <ReservationDetailSkeleton />
      ) : (
        <>
          <div className="px-6">
            <ReservationProgressSection
              requestedDate={viewModel.requestedDate}
              requestedLabel="예약 신청"
              restaurant={viewModel.reservationRestaurant}
              steps={viewModel.reservationProgressSteps}
            />
            <ReservationReceiptInfoCard
              items={viewModel.reservationReceiptInfoItems}
              title="예약 접수 정보"
            />
          </div>
          <ReservationNoticeSection notices={reservationNotices} />
          <ReservationDetailActionBar
            canCancel={canCancelReservation}
            onCancel={handleCancelReservation}
            onContact={handleContact}
          />
          <ReservationCancelDialog
            open={isCancelDialogOpen}
            isConfirming={isCancelingReservation}
            onConfirmCancelPress={handleConfirmCancelPress}
            onOpenChange={handleCancelDialogOpenChange}
          />
        </>
      )}
    </section>
  )
}
