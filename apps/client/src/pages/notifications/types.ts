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

/** 서버 상태를 표시하는 모델. 목적지는 선택 시 현재 대상 상태로 확인한다. */
export interface NewsNotificationTypes {
  id: string
  kind:
    | 'reservationRequested'
    | 'newTimeRequested'
    | 'reservationChecking'
    | 'paymentRequested'
    | 'paymentReminder'
    | 'feeRefunded'
    | 'reservationConfirmed'
    | 'reservationUnavailable'
    | 'alternativeReservationUnavailable'
    | 'visitReminder'
    | 'canceledByUser'
    | 'canceledByRestaurant'
    | 'paymentExpired'
    | 'reviewRequested'
    | 'pointsGranted'
  title: string
  description: string
  createdAt: string
  isRead: boolean
  targetId: number | null
  pointRefund?: true
}

export type NotificationDestinationTypes =
  | {
      kind:
        | 'reservationDetail'
        | 'reservationFailure'
        | 'paymentInfo'
        | 'reservationAlternatives'
      reservationId: string
    }
  | { kind: 'reviewWrite'; reservationId: string; restaurantId: string }
  | { kind: 'mypage' | 'canceledReservations' }
  | { kind: 'unavailable' }
  | { kind: 'newsList' }

export type NewsNotificationSelectionTypes = Pick<
  NewsNotificationTypes,
  'id' | 'kind' | 'targetId' | 'isRead' | 'pointRefund'
>

export type NotificationNewsStateTypes =
  | { status: 'guest' }
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'success'
      notifications: NewsNotificationTypes[]
      hasNextPage: boolean
      isFetchingNextPage: boolean
      isFetching?: boolean
      isFetchNextPageError: boolean
    }
