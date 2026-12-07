# Page Spec: `MyReservationsPage`

Jira: HASHI-73

## Purpose

- 로그인한 사용자가 본인의 예약 정보를 상태별로 확인할 수 있는 예약 정보 페이지를 구현합니다.
- 예약 상태는 `진행 중`, `방문 예정`, `방문 완료`, `방문 취소` 네 가지 chip filter로 구분합니다.
- `방문 취소` 상태에서만 총 건수 오른쪽에 `최신순`을 표시합니다. API 상태값 `CANCELED`와 정렬 요청은 변경하지 않습니다.
- 각 예약 상태마다 카드 UI와 노출 정보가 다르므로 상태별 카드 컴포넌트를 분리합니다.
- 예약 리스트는 무한스크롤로 조회합니다.
- 상단 사용자명/제목과 상태 chip filter는 스크롤해도 고정되어야 합니다.
- status chip을 선택하면 해당 상태의 목록으로 바뀌고 리스트 스크롤 위치는 맨 위로 이동해야 합니다.
- 선택된 status는 URL query param으로 관리해 뒤로가기/앞으로가기 시 이전 필터 상태가 복원되어야 합니다.

## Route

- path: `/my-reservations`
- query:
  - `status?: IN_PROGRESS | UPCOMING | VISITED | CANCELED`
  - 없거나 잘못된 값이면 `IN_PROGRESS`로 처리합니다.
- path constant:
  - `ROUTES.myReservations`
- route owner:
  - `apps/client/src/app/router/routes.ts`
- layout:
  - `RootLayout`
  - `BottomNavigationLayout`
- access type:
  - `authOnly`
- guard:
  - `AuthOnlyRoute`
- lazy loading:
  - `lazyPages.myReservations`
- bottom navigation:
  - yes
  - 하단 네비게이션은 페이지 내부에서 직접 구현하지 않고 `BottomNavigationLayout`에서 제공합니다.
- redirect:
  - unauthenticated: `ROUTES.loginRequired`

## Location

```txt
apps/client/src/pages/myReservations/
├── MyReservationsPage.tsx
├── MyReservationsPage.spec.md
├── components/
│   ├── MyReservationsHeader.tsx
│   ├── ReservationStatusFilter.tsx
│   ├── ReservationListSummary.tsx
│   ├── ReservationListSection.tsx
│   ├── ReservationCardsByStatus.tsx
│   ├── ReservationCardImage.tsx
│   ├── InProgressReservationCard.tsx
│   ├── UpcomingReservationCard.tsx
│   ├── VisitedReservationCard.tsx
│   └── CanceledReservationCard.tsx
├── hooks/
│   ├── useMyReservationsList.ts
│   └── useMyReservationsPage.ts
├── api/
│   └── getMyReservations.ts
├── queries/
│   ├── myReservationsQueryKeys.ts
│   └── useMyReservationsInfiniteQuery.ts
├── utils/
│   └── createMyReservationViewModel.ts
├── constants/
│   └── reservationStatus.ts
├── types.ts
└── index.ts
```

## Requirements

- [ ] 페이지 상단에 `{userName}님의 예약 정보` 제목을 보여줍니다.
- [ ] 상태 필터 chip 4개를 보여줍니다.
  - 진행 중
  - 방문 예정
  - 방문 완료
  - 방문 취소
- [ ] 상태 필터는 HDS 공통 `Chip` 컴포넌트를 사용합니다.
- [ ] 선택된 chip은 active 스타일로 표시합니다.
- [ ] chip 변경 시 해당 상태의 예약 목록을 조회합니다.
- [ ] chip 변경 시 리스트 스크롤 위치를 맨 위로 이동합니다.
- [ ] 진행 중·방문 예정의 예약 상세 및 방문 완료의 리뷰 상세·작성 화면에서 뒤로 돌아오면 기존 필터, 불러온 목록, 스크롤 위치를 복원합니다.
  - 목록 캐시가 만료된 경우에는 상세 진입 시 보관한 페이지 데이터를 초기값으로 복원한 뒤 서버와 다시 동기화합니다.
- [ ] chip 변경 시 URL query의 `status` 값을 갱신합니다.
- [ ] 브라우저 뒤로가기/앞으로가기 시 이전 `status` 필터 상태를 복원합니다.
- [ ] 상단 고정 영역은 스크롤해도 고정됩니다.
  - 제목
  - 상태 chip filter
- [ ] 총 N건 영역은 고정하지 않고 리스트 영역과 함께 스크롤됩니다.
- [ ] 리스트는 무한스크롤로 구현합니다.
- [ ] 무한스크롤 페이지 사이즈는 10개입니다.
- [ ] 조회된 리스트가 비어 있으면 shared `Empty` 컴포넌트를 사용합니다.
- [ ] 하단 네비게이션은 고정으로 유지됩니다.
- [ ] 카드 이미지는 식당/음식 이미지가 없을 경우 fallback 이미지를 보여줍니다.
  - 카드별 크기와 비활성 상태는 page-local `ReservationCardImage`가 관리합니다.
  - 이미지 fallback은 HDS `ImageFallback`을 사용합니다.
- [ ] 각 상태별 카드 UI를 분리합니다.
- [ ] `진행 중`, `방문 예정`, `방문 취소` 탭은 `GET /api/v1/reservations/me` API로 조회합니다.
- [ ] `방문 완료` 탭은 `GET /api/v1/reviews/visited-reservations` API로 조회합니다.
- [ ] `진행 중` 카드의 `상세보기` 클릭 시 `reservationId`를 route params로 넣어 예약 상세 페이지로 이동합니다.
- [ ] 페이지 상단 사용자명은 `GET /api/v1/users/me/profile-summary` 결과의 `nickname`을 사용합니다.

## Status Filter

화면 필터 값은 아래 네 가지로 관리합니다.

```ts
type ReservationStatusFilter =
  | 'IN_PROGRESS'
  | 'UPCOMING'
  | 'VISITED'
  | 'CANCELED'
```

화면 표시명:

```ts
const reservationStatusLabels = {
  IN_PROGRESS: '진행 중',
  UPCOMING: '방문 예정',
  VISITED: '방문 완료',
  CANCELED: '방문 취소',
}
```

필터 chip 목록과 label은 클라이언트에서 UI 상수로 관리합니다. 서버 예약 상태는 `reservationStatus`로 내려오므로 화면 카드 타입에 맞게 변환해서 사용합니다.

## API Integration Scope

이번 연동 범위:

- `진행 중`: `GET /api/v1/reservations/me?status=IN_PROGRESS`
- `방문 예정`: `GET /api/v1/reservations/me?status=UPCOMING`
- `방문 완료`: `GET /api/v1/reviews/visited-reservations?reviewStatus=all`
- `방문 취소`: `GET /api/v1/reservations/me?status=CANCELED`

방문 완료 탭은 리뷰 데이터와 연결되어 있어 `/api/v1/reservations/me`가 아니라 별도 방문 완료 예약 API를 사용합니다. `VISITED`는 `/api/v1/reservations/me`의 status query로 전달하지 않습니다.

## UI By Status

### 1. 진행 중

진행 중 예약은 예약 확정 전 상태입니다.

카드에 표시할 정보:

- 예약 확정 예정 안내 문구
  - 예: `3일 안에 예약이 확정될 예정이에요!`
- 식당 이미지
- 식당명
- 예약 신청일
- 예약 진행 단계
  - 예약 접수
  - 예약 진행 중
  - 예약 확정
- `예약 진행 중` 단계의 현재 dot은 `animate-reservation-progress-dot`으로 두근거리는 진행 중 interaction을 제공합니다.
- 문의하기 버튼
- 상세보기 버튼

진행 단계는 디자인 기준으로 progress 형태를 보여줍니다.

### 2. 방문 예정

방문 예정 예약은 예약이 확정되었고 아직 방문 전인 상태입니다.

카드에 표시할 정보:

- 식당 이미지
- 식당명
- 방문 예정 일시
- 인원
- 취소하기 버튼
- 문의하기 버튼

취소하기 버튼 클릭 시 확인 모달을 띄웁니다.

취소 확인 모달:

- title: `정말 예약을 취소하시겠습니까?`
- description:
  - `예약을 취소하면 방문 예정 내역에서 삭제되며`
  - `동일한 예약은 다시 접수해야 합니다.`
- cancel button: `예약 취소하기` (Figma `8317:36429`, 공용 ReservationCancelDialog)
- close button: `닫기`

취소 성공/실패 안내:

- 취소 성공 시 toast를 사용합니다.
- 취소 실패 시 toast를 사용합니다.
- 현재 toast 컴포넌트 디자인이 확정되지 않았으므로, toast 컴포넌트가 준비된 뒤 적용합니다.
- 취소 성공 모달은 사용하지 않습니다.

### 3. 방문 완료

방문 완료 예약은 `reviewStatus`, `reviewable`,
`reviewUnavailableReason`을 조합한 화면 리뷰 상태에 따라 UI가 달라집니다.

카드에 표시할 공통 정보:

- 식당 이미지
- 식당명
- 방문 일시
- 인원

리뷰 작성 전:

- 별점 선택 UI
- `이 맛집 어떠셨나요?` 문구
- 별점 클릭 시 바로 리뷰 작성 페이지로 이동합니다.
- 리뷰 작성 페이지 진입 시 해당 예약의 `restaurantId`를 사용해 `/restaurants/:restaurantId/reviews/new`로 이동합니다.

리뷰 작성 후:

- 작성한 별점
- `리뷰 작성 완료! +500P` 버튼 또는 안내 영역
- `리뷰 작성 완료! +500P` 버튼 클릭 시 해당 리뷰 상세 페이지로 이동합니다.
- 방문 완료 탭에서 리뷰 상세 페이지로 이동한 경우, 리뷰 상세 상단 뒤로가기 클릭 시
  `/my-reservations?status=VISITED`로 돌아옵니다.

리뷰 삭제 후:

- `리뷰가 삭제된 예약입니다` 문구를 비활성 상태로 표시합니다.
- 문구는 버튼이나 링크가 아니며 리뷰 상세 이동과 재작성을 허용하지 않습니다.

리뷰 미지원 예약:

- `reviewUnavailableReason: UNSUPPORTED_RESERVATION_TYPE`인 어디든 예약은
  카드의 하단 리뷰 영역 전체를 렌더링하지 않습니다.
- 방문 완료 예약 카드의 식당명, 방문 일시, 인원 정보는 그대로 표시합니다.

리뷰 상태는 방문 완료 목록 API에서 함께 내려주는 리뷰 상태 데이터로 판단합니다.

### 4. 예약 취소

예약 취소 상태는 취소된 예약 목록을 보여줍니다.

카드에 표시할 정보:

- 식당 이미지
- 식당명
- 방문 예정이었던 일시
- 인원

시각 스타일:

- 전체적으로 disabled/gray tone
- 텍스트와 이미지가 비활성 상태처럼 보이도록 처리
- 별도 액션 버튼은 없음

## Data Dependencies

### Query

사용자 프로필 요약 API:

```txt
GET /api/v1/users/me/profile-summary
```

- `features/user`의 `useMyProfileSummaryQuery`를 사용합니다.
- `nickname`을 페이지 제목의 `{userName}`으로 표시합니다.
- `profileImageUrl`은 현재 예약 정보 페이지 UI에서 표시하지 않습니다.

예약 목록 조회 API는 상태별로 호출합니다.

API:

```txt
GET /api/v1/reservations/me?status={status}&size=10&cursor={cursor}
```

요청 params:

```ts
{
  status?: 'IN_PROGRESS' | 'UPCOMING' | 'CANCELED'
  cursor?: number
  size?: number
}
```

응답 envelope:

```ts
type MyReservationsApiResponse = {
  success?: boolean
  code?: string
  message?: string
  data?: ReservationListResponse | null
}
```

응답 data:

```ts
type ReservationListResponse = {
  reservations?: ReservationResponse[]
  totalCount?: number
  nextCursor?: number
  hasNext?: boolean
}
```

예약 item:

```ts
type ReservationResponse = {
  reservationId?: number
  reservationType?: 'STANDARD' | 'ANYWHERE'
  reserverName?: string
  restaurantId?: number
  restaurantName?: string
  restaurantImageUrl?: string
  restaurantAddress?: string
  reservedAt?: string
  adultCount?: number
  teenCount?: number
  childCount?: number
  requestNote?: string
  reservationStatus?:
    | 'REQUESTED'
    | 'CONTACTING'
    | 'CONFIRMED'
    | 'VISITED'
    | 'CANCELED'
  confirmDDay?: number
}
```

서버 응답은 화면 타입으로 변환해서 사용합니다.

```ts
type MyReservation = {
  reservationId: string
  restaurantId: string
  restaurantName: string
  restaurantImageUrl?: string | null
  visitDateTime: string
  guestSummary: string
  status: ReservationStatusFilter
}
```

서버 상태와 화면 탭 매핑:

```ts
const reservationStatusMap = {
  REQUESTED: 'IN_PROGRESS',
  CONTACTING: 'IN_PROGRESS',
  CONFIRMED: 'UPCOMING',
  CANCELED: 'CANCELED',
} as const
```

`VISITED`는 `/api/v1/reservations/me` 응답 상태가 아니라 `GET /api/v1/reviews/visited-reservations` 응답을 화면 타입으로 변환해 사용합니다.

진행 중 상태 추가 필드:

```ts
type InProgressReservation = MyReservation & {
  requestedAt: string
  progressStep: 'RECEIVED' | 'CONTACTING' | 'CONFIRMED'
  remainingDays: number
}
```

진행 중 카드의 `progressStep` 매핑:

```ts
const inProgressStepMap = {
  REQUESTED: 'RECEIVED',
  CONTACTING: 'CONTACTING',
} as const
```

`CONFIRMED`는 방문 예정 탭의 `UPCOMING` 카드로 렌더링합니다.

방문 완료 상태 추가 필드:

```ts
type VisitedReservation = MyReservation & {
  reviewActionState:
    | 'HIDDEN'
    | 'DELETED'
    | 'WRITTEN'
    | 'WRITABLE'
    | 'UNAVAILABLE'
  hasReview: boolean
  isReviewable: boolean
  reviewId?: string | null
  reviewUnavailableReason?:
    | 'NOT_VISITED'
    | 'ALREADY_REVIEWED'
    | 'UNSUPPORTED_RESERVATION_TYPE'
    | null
  rating?: number | null
  earnedPoint?: number | null
}
```

방문 완료 상태에서는 별도 방문 완료 예약 API 응답에 리뷰 상태를 함께 포함합니다.
서버 필드 조합은 ViewModel에서 다음 우선순위로 화면 상태로 변환합니다.

1. `UNSUPPORTED_RESERVATION_TYPE` -> `HIDDEN`
2. `reviewStatus: DELETED` -> `DELETED`
3. `reviewStatus: REVIEWED`와 `reviewId` 존재 -> `WRITTEN`
4. `reviewStatus: UNREVIEWED`, `reviewable: true`, `restaurantId` 존재 -> `WRITABLE`
5. 나머지 조합 -> `UNAVAILABLE`

- `HIDDEN`: 하단 리뷰 영역을 렌더링하지 않습니다.
- `DELETED`: 삭제 안내만 표시하고 어떤 액션도 제공하지 않습니다.
- `WRITTEN`: 리뷰 작성 완료 UI를 보여줍니다.
- `WRITABLE`: 리뷰 작성 전 UI를 보여줍니다.
- `UNAVAILABLE`: 리뷰 작성 불가 UI를 보여줍니다.
- 작성된 리뷰가 있으면 `reviewId`, `rating`, `earnedPoint`를 함께 내려줍니다.
- 리뷰 작성 전에는 `restaurantId`와 `reservationId`로 리뷰 작성 페이지에 이동합니다.
- 리뷰 작성 후에는 `reviewId`로 리뷰 상세 페이지에 이동합니다.
- 리뷰 삭제 mutation 성공 시 방문 완료 목록 query를 무효화하고 서버의 최신
  `reviewStatus`를 다시 조회합니다.

pagination:

```ts
type MyReservationsResponse = {
  items: MyReservation[]
  totalCount: number // 서버 totalCount 기준으로 표시합니다.
  nextCursor?: number
  hasNext: boolean
}
```

`GET /api/v1/reservations/me`의 OpenAPI generated type에 `totalCount` 반영이 늦을 수 있으므로, 클라이언트 wrapper 타입에서 `totalCount?: number`를 확장해 사용합니다. 서버가 값을 내려주는 상태에서는 `총 N건`이 무한스크롤로 로드된 현재 item 개수가 아니라 각 상태의 전체 개수로 고정되어야 합니다.

### Infinite Scroll

- 최초 진입 시 selected status 기준 첫 페이지를 조회합니다.
- 한 페이지당 10개씩 조회합니다.
- 리스트 하단 sentinel이 보이면 다음 페이지를 조회합니다.
- `nextCursor`가 없으면 더 이상 요청하지 않습니다.
- status chip이 변경되면 기존 리스트를 초기화하고 첫 페이지부터 다시 조회합니다.
- status chip이 변경되면 리스트 스크롤 위치를 맨 위로 이동합니다.
- 중복 요청을 막기 위해 loading 중에는 다음 페이지 요청을 막습니다.

### Mutation

방문 예정 카드에서 취소하기를 누르면 취소 확인 모달을 띄웁니다.

API:

```txt
POST /api/v1/reservations/{reservationId}/cancel
```

성공 시:

- 현재 `방문 예정` 리스트에서 해당 예약을 제거하거나 refetch합니다.
- `방문 취소` chip으로 이동해 취소된 예약 목록을 표시합니다.
- 취소 성공 toast를 보여줍니다.
- toast 문구는 예약 취소 API 성공 응답의 `message`를 사용합니다.

실패 시:

- 취소 실패 toast를 보여줍니다.
- 실패 toast는 공통 mutation error handler를 따릅니다.

## State

`useMyReservationsPage`는 필터 전환, 취소, 화면 이동을 관리합니다. `useMyReservationsList`는 목록 조회, 페이지 추가, 상세 복귀 시 목록 복원을 관리합니다.

local state:

- `cancelReservationId`

URL state:

- `status` query param
- query 값이 없거나 유효하지 않으면 `DEFAULT_RESERVATION_STATUS`를 사용합니다.

server state:

- 사용자 프로필 요약
- selected status별 예약 목록
- total count
- next cursor
- loading
- error
- fetching next page

derived state:

- 현재 리스트 items
- 현재 선택된 status의 total count
- 취소 확인 모달 open 여부: `cancelReservationId !== null`
- 다음 페이지 조회 가능 여부
- 카드 타입 분기

## UI Structure

```txt
MyReservationsPage
  useMyReservationsPage
  FixedHeaderArea
    MyReservationsHeader
    ReservationStatusFilter
  ReservationList
    ReservationListSummary
    ReservationCardsByStatus
    InProgressReservationCard[]
    UpcomingReservationCard[]
    VisitedReservationCard[]
    CanceledReservationCard[]
    InfiniteScrollSentinel
  ReservationCancelDialog
```

## Component Mapping

HDS component:

- `Chip`
- `Button`
- `Dialog`
- `BottomNavigation`
- `ImageFallback`

HDS icon:

- `ReservationIcon`
- `CheckIcon`
- `StarFillIcon`
- `StarBlankIcon`
- `OrderCancelIcon`

shared component:

- `Empty`

feature component:

- `ReservationCancelDialog`

page-local components:

- `MyReservationsHeader`
- `ReservationStatusFilter`
- `ReservationListSummary`
- `ReservationListSection`
- `ReservationCardsByStatus`
- `ReservationCardImage`
- `InProgressReservationCard`
- `UpcomingReservationCard`
- `VisitedReservationCard`
- `CanceledReservationCard`

api:

- `getMyReservations`

feature api/hooks:

- `features/user/useMyProfileSummaryQuery`
- `features/reservation/useCancelReservationMutation`

feature util:

- `features/reservation/formatReservationDate`
- `features/reservation/formatReservationDateTime`
- `features/reservation/formatReservationGuestSummary`

queries:

- `myReservationsQueryKeys`
- `useMyReservationsInfiniteQuery`

hooks:

- `useMyReservationsList`
- `useMyReservationsPage`
- `shared/hooks/useListReturnRestoration`

constants:

- `reservationStatus`

types:

- `MyReservation`
- `InProgressReservation`
- `UpcomingReservation`
- `VisitedReservation`
- `CanceledReservation`

## Fixed Layout Policy

상단 고정 영역:

- 페이지 제목
- status chip filter

위 영역만 스크롤해도 고정되어야 합니다.

리스트와 함께 스크롤되는 영역:

- 총 N건
- 예약 카드 리스트

구현 기준:

- `app-mobile-fixed-top` 유틸을 사용합니다.
- fixed 영역의 높이만큼 본문 상단 padding을 확보합니다.
- fixed 영역은 배경색을 지정해 리스트가 아래로 스크롤될 때 겹쳐 보이지 않도록 합니다.
- fixed 영역의 elevation은 `shadow-header` 토큰을 사용하고 status filter 하단 `border-b`를 중복 적용하지 않습니다.
- fixed 영역은 모바일 프레임 너비를 벗어나지 않아야 합니다.
- z-index는 하드코딩하지 않고 `z-fixed` 토큰을 사용합니다.
- status chip 변경 또는 예약 취소 성공 시 리스트 컨테이너 스크롤을 맨 위로 이동합니다.

하단 네비게이션:

- `BottomNavigationLayout`이 담당합니다.
- 페이지 내부에서 하단 네비게이션을 직접 렌더링하지 않습니다.
- 본문 리스트는 하단 네비게이션에 가려지지 않도록 bottom padding을 확보합니다.

## Empty State

상태별 예약 목록이 없을 경우 shared `Empty` 컴포넌트를 사용합니다.

`Empty`는 다른 페이지에서도 동일한 그래픽을 사용하고 가운데 설명 텍스트만 달라질 수 있으므로 `shared/components`에 두는 것을 기준으로 합니다.

예약 정보 페이지에서는 아래 내용을 주입합니다.

- empty graphic
- description text
- CTA button text: `일본 맛집 추천받기`
- CTA action: 인기 맛집 또는 추천 리스트 진입 경로로 이동

문구:

- 모든 예약 상태: `가고 싶은 맛집을 찾아 Hashi에게 예약을 맡겨보세요!`

## Loading State

초기 loading:

- 상단 고정 영역은 유지합니다.
- 총 N건 영역과 리스트 영역에 skeleton 또는 loading placeholder를 표시합니다.

다음 페이지 loading:

- 기존 리스트는 유지합니다.
- 리스트 하단에 loading indicator를 표시합니다.

## Error State

초기 조회 실패:

- mock data로 fallback하지 않습니다.
- API 실패를 실제 데이터처럼 보이지 않게 처리합니다.
- ErrorBoundary 정책을 따르거나 페이지 레벨 에러 상태를 명시적으로 렌더링합니다.

다음 페이지 조회 실패:

- 기존 리스트는 유지합니다.
- 하단에 오류 안내와 재시도 버튼을 표시하고, 재시도 전에는 자동 추가 조회를 멈춥니다.

## Navigation

카드 액션:

진행 중:

- 문의하기: Hashi 카카오톡 문의하기로 연결
- 상세보기: `reservationId`를 route params로 넣어 예약 상세 페이지로 이동
  - 예: `/reservations/29`

방문 예정:

- 카드 본문 클릭: `reservationId`를 route params로 넣어 예약 상세 페이지로 이동
- 취소하기: 취소 확인 모달 open
- 문의하기: Hashi 카카오톡 문의하기로 연결

방문 완료:

- 리뷰 작성 전 별점 클릭: 리뷰 작성 페이지 이동
- 리뷰 작성 후 `리뷰 작성 완료! +500P` 클릭: 해당 리뷰 상세 페이지 이동
- 삭제된 리뷰: `리뷰가 삭제된 예약입니다` 비활성 문구만 표시하고 액션 없음
- 어디든 예약: 하단 리뷰 영역 없음

예약 취소:

- 별도 액션 없음

## Validation

- 필터 chip은 항상 하나만 선택됩니다.
- URL query의 `status`는 `ReservationStatusFilterValue`에 포함된 값만 유효합니다.
- 서버에서 내려준 `reservationStatus` 값을 화면 status로 변환한 뒤 카드 타입을 분기합니다.
- 서버에서 정의되지 않은 `reservationStatus` 값이 내려오면 해당 item은 렌더링하지 않거나 error reporting 대상에 포함합니다.
- 무한스크롤 요청 중복을 막습니다.
- `reservationId`가 없는 카드 액션은 실행하지 않습니다.
- 리뷰 작성 전 이동에는 `restaurantId`가 필요합니다.
- 리뷰 작성 후 리뷰 상세 이동에는 `reviewId`가 필요합니다.
- `DELETED`, `HIDDEN`, `UNAVAILABLE` 상태에서는 리뷰 이동 액션을 실행하지 않습니다.

## Accessibility

- 상태 필터 chip group에는 접근 가능한 label을 제공합니다.
- 선택된 chip은 시각적 active 상태뿐 아니라 선택 상태도 전달합니다.
- 카드 내부 버튼은 명확한 label을 가집니다.
  - `예약 취소하기`
  - `문의하기`
  - `예약 상세보기`
- 모달은 `Dialog` 공통 컴포넌트를 사용해 focus trap, aria label, overlay close 정책을 따릅니다.
- 이미지가 장식 목적이면 `alt=""`, 식당 식별에 필요한 이미지라면 식당명 기반 alt를 제공합니다.

## Test Plan

- `pnpm --filter @hashi/client typecheck`
- `pnpm --filter @hashi/client lint`
- `GET /api/v1/reservations/me` 요청에 선택된 status가 query params로 전달되는지 확인
- `GET /api/v1/users/me/profile-summary` 결과의 닉네임이 페이지 제목에 표시되는지 확인
- `IN_PROGRESS`, `UPCOMING`, `CANCELED` 탭에서 `/api/v1/reservations/me`를 호출하는지 확인
- `VISITED` 탭에서 `/api/v1/reviews/visited-reservations`를 호출하고 `/api/v1/reservations/me`를 호출하지 않는지 확인
- 서버 `reservationStatus`가 화면 카드 타입으로 올바르게 매핑되는지 확인
- 진행 중 카드의 상세보기 클릭 시 `reservationId`가 포함된 예약 상세 페이지로 이동하는지 확인
- 방문 예정 카드의 본문 클릭 시 `reservationId`가 포함된 예약 상세 페이지로 이동하는지 확인
- chip 변경 시 status별 리스트가 바뀌는지 확인
- chip 변경 시 리스트 스크롤 위치가 맨 위로 이동하는지 확인
- chip 변경 시 URL query가 갱신되는지 확인
- 브라우저 뒤로가기/앞으로가기 시 이전 필터 상태가 복원되는지 확인
- 무한스크롤 sentinel 노출 시 다음 페이지 요청이 발생하는지 확인
- nextCursor가 없을 때 추가 요청이 발생하지 않는지 확인
- 방문 예정 카드에서 취소 확인 모달이 열리는지 확인
- 취소 성공 후 서버 응답 `message`로 toast가 호출되는지 확인
- 취소 실패 후 toast가 호출되는지 확인
- 방문 완료 카드에서 리뷰 작성 전/후 UI가 다르게 보이는지 확인
- 방문 완료 카드에서 리뷰 작성 전 별점 클릭 시 리뷰 작성 페이지로 이동하는지 확인
- 방문 완료 카드에서 리뷰 작성 완료 버튼 클릭 시 리뷰 상세 페이지로 이동하는지 확인
- 어디든 예약의 방문 완료 카드에서 하단 리뷰 영역이 렌더링되지 않는지 확인
- 삭제된 리뷰에 `리뷰가 삭제된 예약입니다`가 비활성 문구로 표시되는지 확인
- 삭제된 리뷰에서 상세 이동과 재작성이 발생하지 않는지 확인
- 리뷰 삭제 성공 시 방문 완료 목록 query가 무효화되는지 확인
- 예약 취소 상태 카드가 disabled style로 보이는지 확인
- fixed header/filter 영역과 bottom navigation이 모바일 프레임 안에 유지되는지 확인

## Open Questions

- `ReservationCardImage`는 HDS `ImageFallback`을 사용하되 카드별 크기와 비활성 상태를 직접 관리합니다.
