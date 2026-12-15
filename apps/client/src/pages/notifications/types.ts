import type { NoticeBlock, NoticeImage } from '@/features/notice/types'

export type ServiceNoticeTypes = 'notice' | 'event' | 'update'

// 서비스 공지의 화면 표시 모델. 서버 DTO는 features/notice가 소유한다.
export interface ServiceNotice {
  id: number
  type: ServiceNoticeTypes
  title: string
  displayDate: string
  isRead: boolean
  body: NoticeBlock[]
  images: NoticeImage[]
}

export type ServiceNoticeSummary = Omit<ServiceNotice, 'body' | 'images'>

/** 퍼블리싱 표시 모델. 확정되지 않은 서버 DTO와 구분한다. */
interface NewsNotificationBase {
  id: string
  title: string
  description: string
  createdAt: string
  isRead: boolean
}

type ReservationNewsKindTypes =
  | 'reservationRequested'
  | 'newTimeRequested'
  | 'reservationChecking'
  | 'feeRefunded'
  | 'reservationConfirmed'
  | 'reservationUnavailable'
  | 'alternativeReservationUnavailable'
  | 'visitReminder'
  | 'canceledByUser'
  | 'canceledByRestaurant'
  | 'paymentExpired'

export type NewsNotificationTypes = NewsNotificationBase &
  (
    | { kind: ReservationNewsKindTypes; reservationId: string }
    | {
        kind: 'paymentRequested' | 'paymentReminder'
        reservationId: string
        paymentState: 'awaiting' | 'paid' | 'expired'
      }
    | {
        kind: 'reviewRequested'
        reservationId: string
        restaurantId: string
        isReviewWritten: boolean
      }
    | { kind: 'pointsGranted' }
  )

export type NotificationDestinationTypes =
  | {
      kind: 'reservationDetail' | 'paymentInfo' | 'reservationAlternatives'
      reservationId: string
    }
  | { kind: 'reviewWrite'; reservationId: string; restaurantId: string }
  | { kind: 'mypage' }

export type NotificationNewsStateTypes =
  | { status: 'guest' }
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'success'
      notifications: NewsNotificationTypes[]
      hasNextPage: boolean
      isFetchingNextPage: boolean
      isFetchNextPageError: boolean
    }
