import { ReservationCancelDialog } from '@/features/reservation/components'
import { MyReservationsHeader } from '@/pages/myReservations/components/MyReservationsHeader'
import { ReservationListSection } from '@/pages/myReservations/components/ReservationListSection'
import { ReservationStatusFilter } from '@/pages/myReservations/components/ReservationStatusFilter'
import { useMyReservationsPage } from '@/pages/myReservations/hooks/useMyReservationsPage'

export const MyReservationsPage = () => {
  const {
    userName,
    selectedStatus,
    reservations,
    totalCount,
    error,
    isLoading,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
    isRestoringPages,
    isCancelingReservation,
    loadMoreRef,
    listScrollRef,
    isCancelDialogOpen,
    handleStatusChange,
    handleCancelPress,
    handleCancelDialogOpenChange,
    handleContactPress,
    handleConfirmCancelPress,
    handleDetailPress,
    handleEmptyActionPress,
    handleReviewPress,
    handleRetryLoadMore,
  } = useMyReservationsPage()
  if (error) {
    throw error
  }

  return (
    <section className="app-mobile-bottom-nav-content flex h-[calc(100dvh-var(--app-mobile-bottom-nav-height))] min-h-0 flex-col overflow-hidden">
      <div className="z-fixed shrink-0 bg-white px-5 pt-[calc(32px-var(--app-mobile-fixed-header-trim)+var(--safe-area-top,0px))]">
        <MyReservationsHeader userName={userName} />
        <ReservationStatusFilter
          selectedStatus={selectedStatus}
          onStatusChange={handleStatusChange}
        />
      </div>
      <div
        ref={listScrollRef}
        aria-label="예약 목록"
        role="region"
        data-back-preview-loading={isRestoringPages ? '' : undefined}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5"
      >
        <ReservationListSection
          reservations={reservations}
          selectedStatus={selectedStatus}
          totalCount={totalCount}
          hasNextPage={hasNextPage}
          isFetchNextPageError={isFetchNextPageError}
          isFetchingNextPage={isFetchingNextPage}
          isLoading={isLoading}
          loadMoreRef={loadMoreRef}
          onCancelPress={handleCancelPress}
          onContactPress={handleContactPress}
          onDetailPress={handleDetailPress}
          onEmptyActionPress={handleEmptyActionPress}
          onReviewPress={handleReviewPress}
          onRetryLoadMore={handleRetryLoadMore}
        />
      </div>
      <ReservationCancelDialog
        open={isCancelDialogOpen}
        isConfirming={isCancelingReservation}
        onConfirmCancelPress={handleConfirmCancelPress}
        onOpenChange={handleCancelDialogOpenChange}
      />
    </section>
  )
}
